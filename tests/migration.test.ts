import { UPGRADE } from '../src/content/upgradeIds'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { SaveRepository } from '../src/persistence/repository'
import { decodeSave, encodeSave, decodeAmount, encodeAmount } from '../src/persistence/codec'
import { acceptSpin, freshState, settleSpin } from '../src/game/engine'
import { fullBuild } from './fixtures/build'
import { createWheel } from '../src/game/entities'
import { v1State } from './fixtures/v1'
import { v4Fixtures as old } from './fixtures/v4'

let factory: IDBFactory, repository: SaveRepository
beforeEach(async () => { factory = new IDBFactory(); repository = new SaveRepository(factory, 'migration'); await repository.open() })
async function database() {
  return new Promise<IDBDatabase>((resolve, reject) => { const r = factory.open('migration', 1); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
}
async function put(key: string, value: unknown) {
  const db = await database()
  await new Promise<void>((resolve, reject) => { const tx = db.transaction('saves', 'readwrite'); tx.objectStore('saves').put(value, key); tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error) }); db.close()
}
async function read(key: string) {
  const db = await database()
  const result = await new Promise<unknown>((resolve, reject) => { const tx = db.transaction('saves', 'readonly'), r = tx.objectStore('saves').get(key); tx.oncomplete = () => resolve(r.result); tx.onabort = () => reject(tx.error) })
  db.close(); return result
}
describe('owner-authorized development reset and release boundary', () => {
  it.each([1, 2, 3, 4, 5])('archives schema %i current and backup atomically and resets only once', async version => {
    const current = version >= 4 ? { ...(old.pending as object), version } : version === 1 ? v1State('completed') : { ...v1State('completed'), version, tuning: version === 2 ? 'provisional-2' : 'development-3' }
    const backup = v1State('pending')
    await put('current', current); await put('backup', backup)
    const loaded = await repository.load()
    expect(loaded).toEqual({ kind: 'ready', state: freshState() })
    expect(await read('pre-compatibility-reset-v6')).toEqual({ current, backup })
    expect(await read('current')).toEqual(encodeSave(freshState()))
    const pending = acceptSpin(freshState(), 4000, () => 0.3)
    await repository.save(pending, 0)
    const again = await repository.load()
    expect(again.kind === 'ready' && again.state?.accepted).toBe(1)
    expect(await read('pre-compatibility-reset-v6')).toEqual({ current, backup })
  })
  it('never pays an old accepted spin after the authorized reset', async () => {
    await put('current', v1State('pending'))
    const loaded = await repository.load()
    if (loaded.kind !== 'ready' || !loaded.state) throw new Error('Reset did not load')
    expect(settleSpin(loaded.state, 99999).pies).toBe('0')
    expect(loaded.state.pending).toBeNull()
  })
  it('preserves unknown and newer originals without resetting them', async () => {
    for (const current of [{ ...v1State(), tuning: 'unrecognized-v1-rules' }, { ...freshState(), version: 99 }, { version: '5', tuning: 'development-4' }, 'broken']) {
      await put('current', current)
      expect((await repository.load()).kind).not.toBe('ready')
      expect(await read('current')).toEqual(current)
      expect(await read('pre-compatibility-reset-v6')).toBeUndefined()
    }
  })
  it('does not overwrite a newer backup while resetting an older current record', async () => {
    await put('current', v1State())
    const backup = { ...freshState(), version: 99 }
    await put('backup', backup)
    expect((await repository.load()).kind).toBe('blocked')
    expect(await read('current')).toEqual(v1State())
    expect(await read('backup')).toEqual(backup)
  })
  it('protects a valid preserved-baseline backup instead of repeating a prototype reset over it', async () => {
    const current = { ...(old.fresh as object), version: 5 }, backup = encodeSave(freshState())
    await put('current', current); await put('backup', backup)
    expect((await repository.load()).kind).toBe('blocked')
    expect(await read('current')).toEqual(current); expect(await read('backup')).toEqual(backup)
    expect(await read('pre-compatibility-reset-v6')).toBeUndefined()
  })
  it('rolls back all reset writes when any write fails', async () => {
    const current = v1State('completed'), backup = v1State('pending')
    await put('current', current); await put('backup', backup)
    const originalPut = IDBObjectStore.prototype.put
    const fault = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
      if (key === 'current') throw new DOMException('Simulated storage failure', 'QuotaExceededError')
      return originalPut.call(this, value, key)
    })
    try { await expect(repository.load()).rejects.toThrow('Simulated storage failure') } finally { fault.mockRestore() }
    expect(await read('current')).toEqual(current)
    expect(await read('backup')).toEqual(backup)
    expect(await read('pre-compatibility-reset-v6')).toBeUndefined()
  })
})
describe('mantissa/exponent wire format', () => {
  it('round-trips huge, fractional and zero values losslessly', () => {
    for (const value of ['0', '0.01234567890123456789', '1.234567890123456789e+1000', '1e-1000', '123']) expect(decodeAmount(encodeAmount(value))).toBe(value)
    expect(encodeAmount('123')).toEqual(['1.23', 2])
  })
  it.each([{ mantissa: '12.3', exponent: 1 }, { mantissa: '0', exponent: 3 }, { mantissa: '1.0', exponent: 0 }, { mantissa: 'NaN', exponent: 0 }, { mantissa: '1', exponent: 0.5 }, { mantissa: '1', exponent: 1e16 }, '123'])('rejects noncanonical amount %j', value => expect(() => decodeAmount(value)).toThrow())
  it('encodes balances and frozen pending values/totals, not only top-level currency', async () => {
    const pending = acceptSpin(freshState(), 1000, () => 0.3)
    const wire = encodeSave(pending)
    expect(wire.pies).toEqual(['0', 0])
    expect(wire.pending!.l[0].b).toEqual(['3', 0])
    expect(wire.pending!.r[0]).toEqual(['3', 0])
    expect(decodeSave(wire)).toEqual(pending)
    expect(() => decodeSave(pending)).toThrow()
    await repository.save(freshState(), null); await repository.save(pending, 0)
    const loaded = await repository.load()
    expect(loaded.kind === 'ready' && loaded.state).toEqual(pending)
  })
  it('flags purchased wheel level inconsistency locally while preserving originals', async () => {
    const s = freshState()
    await repository.save(s, null)
    const raw = encodeSave(s)
    raw.wheels[0].l = 2
    await put('current', raw)
    const loaded = await repository.load()
    expect(loaded.kind === 'recovery' && loaded.checkId).toBe('WHEEL_LEVEL_COST')
    expect(await read('current')).toEqual(raw)
    expect(await read('integrity-diagnostic')).toEqual({ checkId: 'WHEEL_LEVEL_COST', context: 'Local wheel-level inconsistency; no account flag or cheating conclusion.' })
  })
  it('does not flag an unaffordable next wheel price as an integrity failure', () => {
    expect(decodeSave(encodeSave(freshState()))).toEqual(freshState())
  })
  it('preserves reconstructed calculations for the largest supported active loadout', () => {
    const s = fullBuild(); s.upgrades[UPGRADE.additionalWheelSlot] = 4
    for (let i = 3; i < 7; i++) { const wheel = createWheel('fixture-' + i, 'add-frame'); s.wheels.push(wheel); s.loadout.supportWheelIds.push(wheel.id) }
    const pending = acceptSpin(s, 0, () => 0.3)
    expect(decodeSave(encodeSave(pending))).toEqual(pending)
    expect(pending.pending!.landings).toHaveLength(7)
  })
  it('rejects alternate string amounts inside a current-schema landing', () => {
    const wire = encodeSave(acceptSpin(freshState(), 0, () => 0.3))
    Object.assign(wire.pending!.l[0], { v: '6' })
    expect(() => decodeSave(wire)).toThrow('mantissa/exponent')
  })
})
