import {openSaveDatabase} from './database'
import type {GameState} from '../game/types'
import { freshState } from '../game/engine'
import { decodeSave, encodeSave } from './codec'
import { RevisionConflict, SaveProblem } from './errors'
import { CHECKPOINT_RECENT, CHECKPOINT_OLDER } from './checkpoints'
import type { ResetInput } from '../services/progressResetApi'
export const RESET_INTENT = 'confirmed-progress-reset-v1'
export interface ResetIntent { version: 1; input: ResetInput; revision: number; fresh: ReturnType<typeof encodeSave> }
const database=(factory:IDBFactory,name:string)=>openSaveDatabase(factory,{name,blocked:'Close incompatible game tabs before resetting.'})
// Reset receipts bind the original stored revision; decoding may now take preserving schema steps.
function sourceRevision(raw:unknown):number {decodeSave(raw);return (raw as {revision:number}).revision}
function intent(raw: unknown): {intent:ResetIntent;state:GameState} | null {
  if (raw === undefined) return null
  const r = raw as ResetIntent
  if (!r || r.version !== 1 || !r.input || typeof r.input.id !== 'string' || !/^[a-f0-9-]{36}$/.test(r.input.id) || typeof r.input.answer !== 'string' || !/^\d{10}$/.test(r.input.answer) || !(r.input.accountId === null || typeof r.input.accountId === 'string' && /^\d{17,20}$/.test(r.input.accountId)) || !Number.isSafeInteger(r.revision) || r.revision < 0) throw new SaveProblem('RESET_PENDING', 'A confirmed reset needs attention. Existing progress is paused.')
  const state=decodeSave(r.fresh)
  if((r.fresh as {revision:number}).revision!==r.revision+1)throw new SaveProblem('RESET_PENDING','A confirmed reset needs attention. Existing progress is paused.')
  return {intent:r,state}
}
export async function readResetIntent(factory: IDBFactory, name = 'spinner-incremental-local'): Promise<ResetIntent | null> {
  const db = await database(factory, name)
  try { return await new Promise((resolve, reject) => {
    const tx = db.transaction('saves'), r = tx.objectStore('saves').get(RESET_INTENT)
    tx.oncomplete = () => { try { resolve(intent(r.result)?.intent??null) } catch (error) { reject(error) } }
    tx.onabort = () => reject(tx.error)
  }) } finally { db.close() }
}
// Caller owns the normal gameplay Web Lock and has drained the runtime before preparing.
export async function prepareProgressReset(factory: IDBFactory, input: ResetInput, expectedRevision: number, now: number, name = 'spinner-incremental-local'): Promise<ResetIntent> {
  const db = await database(factory, name)
  try { return await new Promise((resolve, reject) => {
    const tx = db.transaction('saves', 'readwrite'), store = tx.objectStore('saves'), current = store.get('current'), pending = store.get(RESET_INTENT)
    let next: ResetIntent, failure: unknown
    pending.onsuccess = () => { try {
      if (pending.result !== undefined) throw new RevisionConflict('Finish the previously confirmed reset before starting another.')
      if (decodeSave(current.result).revision !== expectedRevision) throw new RevisionConflict('Local progress changed. Reopen Reset Progress.')
      next = { version: 1, input, revision: expectedRevision, fresh: encodeSave({ ...freshState(now), revision: expectedRevision + 1 }) }
      intent(next)
      store.put(next, RESET_INTENT)
    } catch (error) { failure = error; tx.abort() } }
    tx.oncomplete = () => resolve(next)
    tx.onabort = () => reject(failure ?? tx.error)
  }) } finally { db.close() }
}
export async function finishProgressReset(factory: IDBFactory, expected: ResetIntent, now: number, name = 'spinner-incremental-local'): Promise<void> {
  const db = await database(factory, name)
  try { await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('saves', 'readwrite'), store = tx.objectStore('saves'), pending = store.get(RESET_INTENT), current = store.get('current')
    let failure: unknown
    current.onsuccess = () => { try {
      const parsed = intent(pending.result),saved=parsed?.intent
      if (!saved || saved.input.id !== expected.input.id || saved.revision !== expected.revision || sourceRevision(current.result) !== expected.revision) throw new RevisionConflict('Local progress changed during reset. Reload to finish safely.')
      // Intentionally irreversible: no old backup, quarantine, migration or safety archive survives.
      store.clear()
      const fresh=encodeSave(parsed!.state)
      store.put(fresh, 'current'); store.put(fresh, 'backup')
      const checkpoint = { version: 1, capturedAt: now, save: fresh }
      store.put(checkpoint, CHECKPOINT_RECENT); store.put(checkpoint, CHECKPOINT_OLDER)
    } catch (error) { failure = error; tx.abort() } }
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(failure ?? tx.error)
  }) } finally { db.close() }
}
export async function abandonRejectedReset(factory: IDBFactory, id: string, name = 'spinner-incremental-local'): Promise<void> {
  const db = await database(factory, name)
  try { await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('saves', 'readwrite'), store = tx.objectStore('saves'), r = store.get(RESET_INTENT)
    r.onsuccess = () => { if ((r.result as ResetIntent | undefined)?.input.id === id) store.delete(RESET_INTENT) }
    tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error)
  }) } finally { db.close() }
}
