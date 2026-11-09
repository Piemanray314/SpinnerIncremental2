import { needsUpgradeCatalogUpdate } from './upgradeCatalog'
import {pruneRedundantArchives} from './archiveRetention'
import {PRESERVING_ARCHIVES} from './sourceFormats'
import { frameRepairPlan } from './frameRepair'
import { CHECKPOINT_RECENT, CHECKPOINT_OLDER, CHECKPOINT_INTERVAL_MS, readCheckpoint, rebaseCheckpoints } from './checkpoints'
import { freshState } from '../game/engine'
import type { GameState } from '../game/types'
import { SaveProblem, record } from './schema'
import { decodeSave, encodeSave } from './codec'
import { isDevelopmentSave } from './migration'
import { RevisionConflict } from './errors'
import { CalculationError } from '../game/errors'
import { RULES_POLICY } from '../content/revisions'
import type { RulesPolicy } from '../content/revisions'
import { migrationPath } from './rulesMigration'

const protectedFailure = (error: unknown): boolean => error instanceof SaveProblem && ['SAVE_NEWER', 'CONTENT_VERSION', 'MIGRATION_POLICY', 'MIGRATION_RETENTION', 'MIGRATION_COUNTER', 'SAVE_RESET_CONFLICT'].includes(error.checkId)

export type Loaded =
  | { kind: 'ready'; state: GameState | null }
  | { kind: 'recovery'; message: string; backup: GameState | null; checkId: string; canRepair?: boolean }
  | { kind: 'blocked'; message: string; checkId: string }

export class SaveRepository {
  private db: IDBDatabase | null = null
  private factory: IDBFactory | undefined
  private name: string
  private policy: RulesPolicy
  private policyChecked = false
  private now:()=>number
  constructor(factory: IDBFactory | undefined, name = 'spinner-incremental-local', policy: RulesPolicy = RULES_POLICY, now:()=>number=()=>Date.now()) { this.now=now; this.factory = factory; this.name = name; this.policy = policy }
  private decode = (raw: unknown) => decodeSave(raw, this.policy)
  private encode = (state: GameState) => encodeSave(state, this.policy)
  private needsMigration(raw: unknown) { return typeof raw === 'object' && raw !== null && ([6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,22,23].includes((raw as { version: number }).version) || (raw as GameState).version === 24 && ((raw as GameState).rulesRevision !== this.policy.current || needsUpgradeCatalogUpdate(raw))) }
  async open() {
    if (!this.policyChecked) { migrationPath(this.policy.current, this.policy); this.policyChecked = true }
    if (this.db) return
    if (!this.factory) throw new Error('Local storage is unavailable.')
    this.db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = this.factory!.open(this.name, 1)
      request.onupgradeneeded = () => request.result.createObjectStore('saves')
      request.onerror = () => reject(request.error)
      request.onblocked = () => reject(new Error('Another tab is holding an older save connection. Close it and retry.'))
      request.onsuccess = () => {
        request.result.onversionchange = () => { request.result.close(); this.db = null }
        resolve(request.result)
      }
    })
  }
  private async readRecords(): Promise<{ current: unknown; backup: unknown; recent: unknown; older: unknown }> {
    await this.open()
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction('saves', 'readonly'), store = tx.objectStore('saves')
      const current = store.get('current'), backup = store.get('backup'), recent = store.get(CHECKPOINT_RECENT), older = store.get(CHECKPOINT_OLDER)
      tx.oncomplete = () => resolve({ current: current.result, backup: backup.result, recent: recent.result, older: older.result })
      tx.onabort = () => reject(tx.error ?? new Error('Could not read the local save.'))
    })
  }
  async load(): Promise<Loaded> {
    const { current, backup, recent, older } = await this.readRecords()
    if (current === undefined && backup === undefined && recent === undefined && older === undefined) return { kind: 'ready', state: null }
    try {
      if (isDevelopmentSave(current)||current===undefined&&isDevelopmentSave(backup)) return { kind: 'ready', state: await this.resetDevelopmentSave() }
      const state = this.decode(current)
      if(isDevelopmentSave(backup))throw new SaveProblem('SAVE_RESET_CONFLICT','A pre-reset backup was preserved beside current progress. Resolve the mixed baseline before continuing.')
      try { if (backup !== undefined) this.decode(backup) } catch (error) { if (protectedFailure(error)) throw error }
      if (this.needsMigration(current) || this.needsMigration(backup)) return { kind: 'ready', state: await this.migrateRecords() }
      return { kind: 'ready', state }
    } catch (error) {
      // Storage failures are retried; they never imply malformed progress.
      if (!(error instanceof SaveProblem)) throw error
      if (protectedFailure(error)) return { kind: 'blocked', message: error.message, checkId: error.checkId }
      if (['WHEEL_LEVEL_COST', 'ITEM_QUALITY_PURITY'].includes(error.checkId)) {
        try { await this.recordIntegrity(error.checkId) } catch { /* Optional diagnostics must not prevent checkpoint recovery. */ }
      }
      let good: GameState | null
      try { good = this.recoveryPoint(backup, recent, older) } catch (problem) { if (problem instanceof SaveProblem && protectedFailure(problem)) return { kind: 'blocked', message: problem.message, checkId: problem.checkId }; throw problem }
      let canRepair = false
      if (error.checkId === 'FRAME_SCHEMA') { try { canRepair = !!frameRepairPlan(current, backup, this.policy) } catch { /* No automatic repair of any other inconsistency. */ } }
      return { kind: 'recovery', message: error.message, backup: good, checkId: error.checkId, ...(canRepair ? { canRepair: true } : {}) }
    }
  }
  private recoveryPoint(backup: unknown, recent: unknown, older: unknown): GameState | null {
    try { if (backup !== undefined && !isDevelopmentSave(backup)) return this.decode(backup) } catch (error) { if (!(error instanceof SaveProblem) || protectedFailure(error)) throw error }
    for (const raw of [recent, older]) {
      try { const checkpoint = readCheckpoint(raw, this.decode); if (checkpoint) return checkpoint.state } catch (error) { if (!(error instanceof SaveProblem)) throw error /* Unreadable optional history stays untouched. */ }
    }
    return null
  }
  private retainCheckpoint(store: IDBObjectStore, save: unknown, recent: unknown, older: unknown) {
    const now = this.now()
    if (!Number.isSafeInteger(now) || now < 0) return
    // No history decoding on animation updates, and only inspect old payloads
    // on a write when a checkpoint rotation is actually due.
    if (record(recent) && Number.isSafeInteger(recent.capturedAt) && Number(recent.capturedAt) >= 0 && now - Number(recent.capturedAt) < CHECKPOINT_INTERVAL_MS) return
    let previous: ReturnType<typeof readCheckpoint> = null
    try { previous = readCheckpoint(recent, this.decode) } catch (error) { if (!(error instanceof SaveProblem)) throw error; if (protectedFailure(error)) return }
    try { readCheckpoint(older, this.decode) } catch (error) { if (!(error instanceof SaveProblem)) throw error; if (protectedFailure(error)) return }
    // Keep snapshots spaced apart rather than replacing every checkpoint with
    // consecutive autosaves. Rotation is atomic with the already-validated save.
    if (previous) store.put(previous.envelope, CHECKPOINT_OLDER)
    store.put({ version: 1, capturedAt: now, save }, CHECKPOINT_RECENT)
  }
  async repairFrames(): Promise<void> {
    await this.open()
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction('saves', 'readwrite'), store = tx.objectStore('saves')
      const current = store.get('current'), backup = store.get('backup')
      let failure: unknown
      backup.onsuccess = () => {
        try {
          const plan = frameRepairPlan(current.result, backup.result, this.policy)
          if (!plan) throw new RevisionConflict('The save changed or no longer needs this repair. Reload before continuing.')
          const repaired = this.encode(plan.current), recovery = this.encode(plan.backup)
          const archiveKey = 'pre-support-frame-repair:' + this.now() + ':' + plan.current.revision
          store.add({ current: current.result, backup: backup.result }, archiveKey)
          rebaseCheckpoints(store, repaired, this.now(), archiveKey)
          store.put(repaired, 'current'); store.put(recovery, 'backup')
          pruneRedundantArchives(store)
        } catch (error) { failure = error; tx.abort() }
      }
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(failure ?? tx.error ?? new Error('Repair failed. Original checkpoints were preserved.'))
    })
  }
  private async migrateRecords(): Promise<GameState> {
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction('saves', 'readwrite'), store = tx.objectStore('saves')
      const current = store.get('current'), backup = store.get('backup'), archives=PRESERVING_ARCHIVES.map(plan=>({plan,request:store.get(plan.key)}))
      let state: GameState, failure: unknown
      archives[archives.length-1].request.onsuccess = () => {
        try {
          state = this.decode(current.result)
          let recovery = state
          try { if (backup.result !== undefined) recovery = this.decode(backup.result) } catch (error) { if (protectedFailure(error)) throw error }
          if (!this.needsMigration(current.result) && !this.needsMigration(backup.result)) return
          const pair={current:current.result,backup:backup.result}
          if ([current.result,backup.result].some(needsUpgradeCatalogUpdate)) store.add(pair, 'pre-upgrade-catalog:' + crypto.randomUUID())
          const versions=[current.result,backup.result].map(raw=>Number((raw as {version?:number})?.version))
          // v13/v14 historically used their dedicated archives; keep their keys.
          for(const {plan,request} of archives){
            const needed=plan.before<=15?versions.includes(plan.before-1):versions.some(version=>version<plan.before)
            if(needed&&request.result===undefined)store.put(pair,plan.key)
          }
          if(!versions.includes(13)&&!versions.includes(14))store.put(pair,'pre-rules-migration')
          store.put(this.encode(state), 'current'); store.put(this.encode(recovery), 'backup')
        } catch (error) { failure = error; tx.abort() }
      }
      tx.oncomplete = () => resolve(state)
      tx.onabort = () => reject(failure ?? tx.error ?? new Error('The rules update could not be saved. Original records were preserved.'))
    })
  }
  private async recordIntegrity(checkId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction('saves', 'readwrite'), store = tx.objectStore('saves')
      store.put({ checkId, context: 'Local item inconsistency; no account flag or cheating conclusion.' }, 'integrity-diagnostic')
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error ?? new Error('Could not record the local diagnostic.'))
    })
  }
  private async resetDevelopmentSave(): Promise<GameState> {
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction('saves', 'readwrite'), store = tx.objectStore('saves')
      const current = store.get('current'), backup = store.get('backup')
      const archive = store.get('pre-guide-reset-v13')
      let state: GameState, failure: unknown
      archive.onsuccess = () => {
        try {
          if (!isDevelopmentSave(current.result)&&!(current.result===undefined&&isDevelopmentSave(backup.result))) { state = this.decode(current.result); return }
          if (backup.result !== undefined && !isDevelopmentSave(backup.result)) {
            try { this.decode(backup.result) } catch (error) { if (protectedFailure(error)) throw error }
            throw new SaveProblem('SAVE_RESET_CONFLICT', 'A different recovery revision was preserved. Resolve it before starting fresh.')
          }
          state = freshState(this.now())
          state.rulesRevision = this.policy.current
          const wire = this.encode(state)
          if (archive.result === undefined) store.put({ current: current.result, backup: backup.result }, 'pre-guide-reset-v13')
          rebaseCheckpoints(store, wire, this.now(), 'pre-guide-reset-v13')
          store.put(wire, 'current'); store.put(wire, 'backup')
          pruneRedundantArchives(store)
        } catch (error) { failure = error; tx.abort() }
      }
      tx.oncomplete = () => resolve(state)
      tx.onabort = () => reject(failure ?? tx.error ?? new Error('Development reset could not finish. Original records were preserved.'))
    })
  }
  async save(next: GameState, expectedRevision: number | null): Promise<void> {
    const wire = this.encode(next)
    this.decode(wire) // Refuse an unreadable serialized result before any checkpoint is overwritten.
    await this.open()
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction('saves', 'readwrite'), store = tx.objectStore('saves')
      let failure: unknown
      const request = store.get('current')
      const backup = store.get('backup'), recent = store.get(CHECKPOINT_RECENT), older = store.get(CHECKPOINT_OLDER)
      older.onsuccess = () => {
        try {
          if (request.result === undefined && (backup.result !== undefined || recent.result !== undefined || older.result !== undefined)) throw new RevisionConflict('Reload to recover the existing checkpoint before creating progress.')
          if (this.needsMigration(request.result) || this.needsMigration(backup.result)) throw new RevisionConflict('Reload to finish the rules update before saving.')
          try { if (backup.result !== undefined) this.decode(backup.result) } catch (error) { if (protectedFailure(error)) throw error }
          const previous = request.result === undefined ? null : this.decode(request.result)
          if ((previous?.revision ?? null) !== expectedRevision) throw new RevisionConflict('The save changed in another tab. Reload before continuing.')
          if (previous && next.revision !== previous.revision + 1) throw new CalculationError('SAVE_REVISION', 'Save revision did not advance exactly once.')
          this.retainCheckpoint(store, previous ? request.result : wire, recent.result, older.result)
          store.put(previous ? request.result : wire, 'backup')
          store.put(wire, 'current')
        } catch (error) { failure = error; tx.abort() }
      }
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(failure ?? tx.error ?? new Error('The browser could not save progress.'))
    })
  }
  async recover(): Promise<void> {
    await this.open()
    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction('saves', 'readwrite'), store = tx.objectStore('saves')
      let failure: unknown
      const current = store.get('current'), backup = store.get('backup'), recent = store.get(CHECKPOINT_RECENT), older = store.get(CHECKPOINT_OLDER)
      older.onsuccess = () => {
        try {
          let currentIsValid = false
          try { this.decode(current.result); currentIsValid = true } catch (error) {
            if (protectedFailure(error)) throw error
          }
          if (currentIsValid) throw new RevisionConflict('The local save is readable again. Reload to continue without rolling it back.')
          if(isDevelopmentSave(backup.result))throw new SaveProblem('SAVE_RESET_CONFLICT','This backup predates the approved guide reset and was preserved.')
          const restored = this.recoveryPoint(backup.result, recent.result, older.result)
          if (!restored) throw new SaveProblem('RECOVERY_UNAVAILABLE', 'No valid recovery checkpoint was found. Original records were preserved.')
          if (this.needsMigration(backup.result)) store.put({ current: current.result, backup: backup.result }, 'pre-rules-migration')
          store.put(current.result ?? null, 'quarantine')
          const wire = this.encode(restored)
          const archiveKey = 'pre-local-recovery:' + this.now() + ':' + restored.revision
          store.add({ current: current.result, backup: backup.result }, archiveKey)
          rebaseCheckpoints(store, wire, this.now(), archiveKey)
          store.put(wire, 'current'); store.put(wire, 'backup')
        } catch (error) { failure = error; tx.abort() }
      }
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(failure ?? tx.error ?? new Error('Could not restore the recovery point.'))
    })
  }
  close() { this.db?.close(); this.db = null }
}
