import { UPGRADE } from '../src/content/upgradeIds'
import { fullBuild as freshState , payingRandom } from './fixtures/build'
import { encodeSave } from '../src/persistence/codec'
import { beforeEach, describe, expect, it } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import { acceptSpin, freshState as lockedState, settleSpin, transact } from '../src/game/engine'
import { SaveRepository } from '../src/persistence/repository'
import { SaveProblem, validateSave } from '../src/persistence/schema'
import type { GameState } from '../src/game/types'
import { GameController } from '../src/runtime/controller'

let factory: IDBFactory
let repository: SaveRepository
beforeEach(() => { factory = new IDBFactory(); repository = new SaveRepository(factory, 'test') })
async function put(key: string, value: unknown) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => { const r = factory.open('test', 1); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
  await new Promise<void>((resolve, reject) => { const tx = db.transaction('saves', 'readwrite'); tx.objectStore('saves').put(value, key); tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error) })
  db.close()
}

describe('validated local storage and recovery', () => {
  it('round-trips a pending outcome and settles it once after refresh', async () => {
    const state = freshState()
    await repository.save(state, null)
    const pending = acceptSpin(state, 1000, payingRandom())
    await repository.save(pending, state.revision)
    repository.close()
    const reloaded = await repository.load()
    expect(reloaded.kind).toBe('ready')
    if (reloaded.kind !== 'ready' || !reloaded.state) throw new Error('No save')
    expect(reloaded.state.pending).toEqual(pending.pending)
    const done = settleSpin(reloaded.state, 3000)
    await repository.save(done, pending.revision)
    const again = await repository.load()
    if (again.kind !== 'ready' || !again.state) throw new Error('No save')
    expect(settleSpin(again.state, 90000).pies).toBe('26.47008')
    expect(again.state.settled).toBe(1)
  })
  it('rejects stale concurrent writes without overwriting the winner', async () => {
    const state = freshState()
    await repository.save(state, null)
    const a = transact(state, { type: 'reduced-motion', enabled: true })
    const b = acceptSpin(state, 0, () => 0)
    const results = await Promise.allSettled([repository.save(a, 0), repository.save(b, 0)])
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1)
    expect(results.filter(r => r.status === 'rejected')).toHaveLength(1)
    const loaded = await repository.load()
    expect(loaded.kind === 'ready' && loaded.state?.revision).toBe(1)
  })
  it('persists a one-time support grant without granting or charging again on reload', async () => {
    const state = lockedState();state.guide.step=6; state.pies = state.lifetimePies = '100'
    await repository.save(state, null)
    const unlocked = transact(state, { type: 'buy-global', upgradeId: UPGRADE.anotherOne, mode: 1 })
    await repository.save(unlocked, state.revision); repository.close()
    const loaded = await repository.load()
    if (loaded.kind !== 'ready' || !loaded.state) throw new Error('No save')
    expect(loaded.state).toEqual(unlocked)
    expect(loaded.state.wheels).toHaveLength(2); expect(loaded.state.pies).toBe('0')
    expect(() => transact(loaded.state!, { type: 'buy-global', upgradeId: UPGRADE.anotherOne, mode: 1 })).toThrow('Maximum')
  })
  it('offers last-good recovery without silently resetting malformed progress', async () => {
    const state = freshState()
    await repository.save(state, null)
    const pending = acceptSpin(state, 1000, payingRandom())
    await repository.save(pending, 0)
    await repository.save(settleSpin(pending, 3000), 1)
    await put('current', { version: 1, pies: 'broken' })
    const broken = await repository.load()
    expect(broken.kind).toBe('recovery')
    expect(broken.kind === 'recovery' && broken.backup?.pending?.id).toBe(1)
    await repository.recover()
    const recovered = await repository.load()
    if (recovered.kind !== 'ready' || !recovered.state) throw new Error('No recovery')
    expect(settleSpin(recovered.state, 3000).pies).toBe('26.47008')
    expect(recovered.state.diagnostics).toEqual([])
  })
  it('refuses a newer save without replacing it or restoring over it', async () => {
    await repository.save(freshState(), null)
    await put('current', { ...freshState(), version: 999 })
    const result = await repository.load()
    expect(result.kind).toBe('blocked')
    await expect(repository.save(freshState(), 0)).rejects.toThrow('newer')
    await expect(repository.recover()).rejects.toThrow('newer')
    expect((await repository.load()).kind).toBe('blocked')
  })
  it('keeps both records when no valid recovery exists and refuses replacement', async () => {
    await repository.save(freshState(), null)
    await put('current', 'broken'); await put('backup', 'also broken'); await put('checkpoint-recent', 'broken'); await put('checkpoint-older', 'broken')
    const result = await repository.load()
    expect(result.kind === 'recovery' && result.backup).toBe(null)
    await expect(repository.save(freshState(), null)).rejects.toThrow()
  })
  it('offers a valid backup when a current-schema content header is missing', async () => {
    await repository.save(freshState(), null)
    const raw = encodeSave(freshState()) as Record<string, unknown>
    delete raw.tuning
    await put('current', raw)
    const result = await repository.load()
    expect(result.kind).toBe('recovery')
    expect(result.kind === 'recovery' && result.backup).toEqual(freshState())
  })
  it('does not recover over a content-incompatible save that appeared after the prompt', async () => {
    await repository.save(freshState(), null)
    await put('current', 'broken')
    expect((await repository.load()).kind).toBe('recovery')
    await put('current', { ...freshState(), tuning: 'future-rules' })
    await expect(repository.recover()).rejects.toThrow('different development rules')
    expect((await repository.load()).kind).toBe('blocked')
  })
  it('does not roll back a valid current save from a stale recovery prompt', async () => {
    await repository.save(freshState(), null)
    await put('current', 'broken')
    expect((await repository.load()).kind).toBe('recovery')
    await put('current', encodeSave(freshState()))
    await expect(repository.recover()).rejects.toThrow('readable again')
    const loaded = await repository.load()
    expect(loaded.kind === 'ready' && loaded.state?.revision).toBe(0)
  })
  it('drains recovery during takeover and does not reactivate the old tab', async () => {
    await repository.save(freshState(), null)
    await put('current', 'broken')
    let resume!: () => void
    const held = new Promise<void>(resolve => { resume = resolve })
    class DelayedRecovery extends SaveRepository {
      override async recover() { await held; return super.recover() }
    }
    const delayed = new DelayedRecovery(factory, 'test')
    const game = new GameController(delayed, { mono: () => 0, wall: () => 1000 }, () => 0)
    await game.activate()
    expect(game.getSnapshot().mode).toBe('recovery')
    const recovering = game.recover()
    const releasing = game.release()
    resume()
    await Promise.all([recovering, releasing])
    expect(game.getSnapshot().mode).toBe('standby')
    await game.spin()
    const loaded = await repository.load()
    expect(loaded.kind === 'ready' && loaded.state?.accepted).toBe(0)
  })
  it('reports unavailable storage without promising successful saves', async () => {
    const unavailable = new SaveRepository(undefined)
    await expect(unavailable.load()).rejects.toThrow('unavailable')
    await expect(unavailable.save(freshState(), null)).rejects.toThrow('unavailable')
  })
})

describe('schema and integrity diagnostics', () => {
  it.each([
    ['OWNERSHIP_DUPLICATE', (s: GameState) => { s.slots[1].id = s.slots[0].id }],
    ['OWNERSHIP_ASSIGNMENT', (s: GameState) => { s.inventory.push('s1') }],
    ['BALANCE_LIFETIME', (s: GameState) => { s.pies = '1' }],
    ['NUMERIC_ENCODING', (s: GameState) => { s.rotations = 'Infinity' }],
    ['WHEEL_ORDER', (s: GameState) => { s.loadout.supportWheelIds.push(s.loadout.mainWheelId) }],
    ['SPIN_SEQUENCE', (s: GameState) => { s.accepted = 7 }],
  ])('identifies %s without mutating input or making accusations', (id, mutate) => {
    const state = freshState(); mutate(state)
    const before = JSON.stringify(state)
    try { validateSave(state); throw new Error('Expected rejection') }
    catch (error) { expect(error).toBeInstanceOf(SaveProblem); expect((error as SaveProblem).checkId).toBe(id) }
    expect(JSON.stringify(state)).toBe(before)
  })
  it('rejects changed pending rewards, geometry and missing fields', () => {
    const pending = acceptSpin(freshState(), 0, payingRandom())
    const geometry = structuredClone(pending); geometry.pending!.landings[0].to = 0
    expect(() => validateSave(geometry)).toThrow()
    const trace = structuredClone(pending); trace.pending!.pies.value = '9000'
    expect(() => validateSave(trace)).toThrow('calculation')
    const snapshot = structuredClone(pending); snapshot.pending!.landings[0].value = '7'
    expect(() => validateSave(snapshot)).toThrow('calculation')
    for (const field of ['pending', 'last', 'wheels', 'slots']) {
      const missing: Record<string, unknown> = structuredClone(pending) as unknown as Record<string, unknown>
      delete missing[field]
      expect(() => validateSave(missing)).toThrow()
    }
  })
  it('round-trips economic values beyond native-number range', () => {
    const state = freshState()
    state.pies = state.lifetimePies = '1.234567890123456789e+1000'
    expect(validateSave(JSON.parse(JSON.stringify(state))).pies).toBe(state.pies)
  })
})
