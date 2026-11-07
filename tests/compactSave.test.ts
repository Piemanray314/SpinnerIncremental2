import { describe, expect, it, vi } from 'vitest'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import v7 from './fixtures/v7.json'
import { UPGRADE, UPGRADE_IDS, LEGACY_UPGRADE_MAP } from '../src/content/upgradeIds'
import { CATALOG, validateCatalog } from '../src/content/validation'
import { UPGRADES } from '../src/content/upgrades'
import { acceptSpin, freshState, settleSpin, transact } from '../src/game/engine'
import { createSlot } from '../src/game/entities'
import { amount, plus } from '../src/game/numbers'
import { encodeAmount, decodeAmount, encodeSave, decodeSave } from '../src/persistence/codec'
import type { UpgradeId } from '../src/game/types'
import { fullBuild } from './fixtures/build'
import { SaveRepository } from '../src/persistence/repository'

const bytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length

describe('permanent six-digit upgrade identities', () => {
  it('registers the owner-approved IDs without coupling them to names or list order', () => {
    expect(UPGRADE).toEqual({ tastyPies: '000000', scrumptiousPies: '000001', economicBoom: '000002', spinningForSlots: '000003', anotherOne: '001000', multipliers: '001001', additionalWheelSlot: '001002', fasterWheels: '001003', luckyWheels: '001004', powerWheels: '001005', infiniteEnergyGlitch: '001006' })
    expect(new Set(UPGRADE_IDS).size).toBe(11)
    for (const u of UPGRADES) {
      expect(u.id).toMatch(/^0\d{5}$/)
      expect(u.id.slice(1, 3)).toBe(u.category === 'Slots' ? '00' : '01')
    }
    expect(() => validateCatalog({ ...CATALOG, upgrades: [...UPGRADES].reverse().map(u => ({ ...u, name: 'Replaceable Copy' })) })).not.toThrow()
    const state = freshState(); state.pies = state.lifetimePies = '5'
    expect(transact(state, { type: 'buy-global', upgradeId: '000000', mode: 1 }).upgrades['000000']).toBe(1)
    expect(() => transact(state, { type: 'buy-global', upgradeId: 'tastyPies' as UpgradeId, mode: 1 })).toThrow()
  })
  it('rejects category mismatches, numeric IDs, and missing leading zeros', () => {
    const wrongCategory = UPGRADES.map(u => u.id === UPGRADE.tastyPies ? { ...u, category: 'Wheels' as const } : u)
    expect(() => validateCatalog({ ...CATALOG, upgrades: wrongCategory })).toThrow(/six-digit/)
    for (const id of [0, '0', '00000', '0000000', '00000a']) {
      expect(() => validateCatalog({ ...CATALOG, upgrades: [{ ...UPGRADES[0], id: id as UpgradeId }, ...UPGRADES.slice(1)] })).toThrow()
    }
  })
})

describe('compact schema-8 encoding 1', () => {
  it.each(['0', '1', '0.00123', '123.456', '1e+150000', '1e-150000'])('round-trips exact canonical amount %s', input => {
    const value = amount(input), wire = encodeAmount(value)
    expect(wire).toHaveLength(2); expect(typeof wire[0]).toBe('string')
    expect(decodeAmount(JSON.parse(JSON.stringify(wire)))).toBe(value)
  })
  it.each([[1, 0], ['01', 0], ['1.0', 0], ['10', 0], ['0', 1], ['-1', 0], ['NaN', 0], ['1', 0.5], ['1', 1e16], ['1'], ['1', 0, 2]])('rejects noncanonical or malformed amount tuple %j', (...wire) => {
    expect(() => decodeAmount(wire)).toThrow()
  })
  it('omits completed calculations while preserving every economic and ownership field', () => {
    const pending = acceptSpin(fullBuild(), 1000, () => 0.3)
    const completed = settleSpin(pending, 4000), original = structuredClone(completed), wire = encodeSave(completed)
    expect(wire).toMatchObject({ version: 11, encoding: 1 })
    expect(wire).not.toHaveProperty('last'); expect(wire.pending).toBeNull()
    expect(decodeSave(wire)).toEqual({ ...completed, last: null })
    expect(completed).toEqual(original); expect(completed.last).not.toBeNull()
    expect(settleSpin(decodeSave(wire), 99999)).toEqual({ ...completed, last: null })
  })
  it('serializes frozen pending inputs without calculation trees and settles once after refresh', () => {
    const state = acceptSpin(fullBuild(), 1000, () => 0.3), wire = encodeSave(state)
    expect(JSON.stringify(wire.pending)).not.toMatch(/children|label|calculation/)
    const loaded = decodeSave(wire)
    expect(loaded.pending).toEqual(state.pending)
    // Independent arithmetic: (3×2 + 2.4×1.4)×(2.4×1.4) = 31.4496; 3681°/360 = 10.225.
    expect(loaded.pending!.pies.value).toBe('31.4496'); expect(loaded.pending!.rotations.value).toBe('10.225')
    const done = settleSpin(loaded, 4000)
    expect(done.pies).toBe(plus(state.pies, '31.4496'))
    const refreshed = decodeSave(encodeSave(done))
    expect(settleSpin(refreshed, 99999)).toEqual(refreshed)
  })
  it('uses saved effects, targets, names and source identities without current object lookups', () => {
    const state = acceptSpin(fullBuild(), 1000, () => 0.3), spin = state.pending!
    for (const [i, l] of spin.landings.entries()) {
      l.wheelDefinitionId = 'retired-frame'; l.slotDefinitionId = 'retired-slot'
      l.wheelName = 'Historical Wheel ' + i; l.slotName = 'Historical Slot ' + i
    }
    // Definition/name changes are copy only; actual AST source identities remain immutable.
    const loaded = decodeSave(encodeSave(state))
    expect(loaded.pending!.pies.value).toBe('31.4496')
    expect(loaded.pending!.landings.map(l => [l.wheelId, l.slotId, l.effect, l.currency, l.wheelName, l.slotName])).toEqual(spin.landings.map(l => [l.wheelId, l.slotId, l.effect, l.currency, l.wheelName, l.slotName]))
  })
  it('preserves independent owned rows and references as collections grow', () => {
    const state = freshState()
    for (let i = 6; i <= 256; i++) { const s = createSlot('s' + i, 'pie1'); s.name = 'Owned ' + i; state.slots.push(s); state.inventory.push(s.id) }
    state.nextSlot = 257
    const wire = encodeSave(state)
    expect(decodeSave(wire)).toEqual(state)
    expect(wire.slots).toHaveLength(256)
    expect(bytes(wire)).toBeLessThan(26000)
  })
  it('rejects unsupported envelopes and altered accepted inputs/results', () => {
    const wire = encodeSave(acceptSpin(fullBuild(), 1000, () => 0.3))
    for (const bad of [{ ...wire, version: 12 }, { ...wire, encoding: 2 }]) expect(() => decodeSave(bad)).toThrow(/newer version/)
    const future = structuredClone(wire); Object.assign(future.pending!, { v: 8 })
    expect(() => decodeSave(future)).toThrow(/newer version/)
    const mutations = [
      (s: typeof wire) => { s.pending!.r[0] = ['4.1', 1] },
      (s: typeof wire) => { s.pending!.l[0].v = ['7', 0] },
      (s: typeof wire) => { s.pending!.l[0].k[2] = 1 },
      (s: typeof wire) => { s.pending!.l[0].a[2] += 10 },
      (s: typeof wire) => { Object.assign(s.pending!.l[1], { e: ['unknown', 'main', ['2', 0]] }) },
      (s: typeof wire) => { Object.assign(s.pending!.l[1], { e: ['a', 'unknown', ['2', 0]] }) },
      (s: typeof wire) => { Object.assign(s.pending!, { u: { ...s.pending!.u, tastyPies: 1 } }) },
    ]
    for (const mutate of mutations) { const bad = structuredClone(wire); mutate(bad); expect(() => decodeSave(bad)).toThrow() }
  })
})

describe('preserved verbose schema-7 transition', () => {
  it('maps all purchased levels and actual payments, without resetting progress or refunding', () => {
    const loaded = decodeSave(v7.owned)
    for (const [old, id] of Object.entries(LEGACY_UPGRADE_MAP)) {
      expect(loaded.upgrades[id]).toBe(v7.owned.upgrades[old as keyof typeof v7.owned.upgrades])
      const expected = v7.owned.upgradeSpending[old as keyof typeof v7.owned.upgradeSpending]
      expect(loaded.upgradeSpending[id]).toEqual(Object.fromEntries(Object.entries(expected).map(([c, a]) => [c, amount(a.mantissa + 'e' + a.exponent)])))
    }
    expect(loaded.revision).toBe(v7.owned.revision + 4)
    expect(loaded.wheels.map(w => w.level)).toEqual(v7.owned.wheels.map(w => w.level))
    expect(loaded.loadout).toEqual(v7.owned.loadout); expect(loaded.creditedRefunds).toEqual({})
    expect(loaded.pies).toBe(amount(v7.owned.pies.mantissa + 'e' + v7.owned.pies.exponent))
    expect(decodeSave(encodeSave(loaded))).toEqual(loaded)
  })
  it('preserves accepted old outcomes and drops only completed history', () => {
    const pending = decodeSave(v7.pending), loaded = decodeSave(encodeSave(pending))
    expect(loaded.pending).toEqual(pending.pending)
    expect(loaded.pending!.pies.value).toBe('80.8') // ((3+1)×2×1.2×4 + 2)×2.
    expect(loaded.pending!.rotations.value).toBe('10.182523')
    const done = settleSpin(loaded, 10000), oldDone = decodeSave(v7.completed)
    expect({ ...done, revision: oldDone.revision, last: null }).toEqual(oldDone)
    expect(encodeSave(oldDone)).not.toHaveProperty('last')
    expect(decodeSave(encodeSave(oldDone))).toEqual(oldDone)
  })
  it('cuts representative three-wheel saves by over 90%, including pending spins', () => {
    for (const old of [v7.pending, v7.completed]) expect(bytes(encodeSave(decodeSave(old)))).toBeLessThan(bytes(old) / 10)
  })
  it('atomically converts mixed checkpoints, preserves originals on failure, and never repeats migration', async () => {
    const factory = new IDBFactory(), repo = new SaveRepository(factory, 'compact-transition'); await repo.open()
    const db = await new Promise<IDBDatabase>(resolve => { const request = factory.open('compact-transition', 1); request.onsuccess = () => resolve(request.result) })
    const put = (key: string, value: unknown) => new Promise<void>(resolve => { const tx = db.transaction('saves', 'readwrite'); tx.objectStore('saves').put(value, key); tx.oncomplete = () => resolve() })
    const read = (key: string) => new Promise<unknown>(resolve => { const tx = db.transaction('saves'), request = tx.objectStore('saves').get(key); tx.oncomplete = () => resolve(request.result) })
    try {
      const current = v7.pending, backup = encodeSave(decodeSave(v7.fresh))
      await put('current', current); await put('backup', backup)
      const originalPut = IDBObjectStore.prototype.put
      const fault = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function(this: IDBObjectStore, value, key) { if (key === 'backup') throw new Error('Compact migration failure'); return originalPut.call(this, value, key) })
      try { await expect(repo.load()).rejects.toThrow(/Compact migration failure/) } finally { fault.mockRestore() }
      expect(await read('current')).toEqual(current); expect(await read('backup')).toEqual(backup)
      expect(await read('pre-rules-migration')).toBeUndefined()
      const loaded = await repo.load(); expect(loaded.kind).toBe('ready')
      expect(await read('pre-rules-migration')).toEqual({ current, backup })
      const compact = await read('current')
      expect(compact).toEqual(encodeSave(decodeSave(current)))
      expect(await read('backup')).toEqual(backup)
      await repo.load(); expect(await read('current')).toEqual(compact)
      await put('current', { malformed: true }); await put('backup', v7.pending)
      expect((await repo.load()).kind).toBe('recovery'); await repo.recover()
      const recovered = decodeSave(await read('current'))
      expect(recovered.pending).toEqual(decodeSave(v7.pending).pending)
      expect(await read('current')).toEqual(await read('backup'))
      await expect(repo.recover()).rejects.toThrow(/readable again/)
      const future = { ...encodeSave(recovered), encoding: 2 }
      await put('backup', future)
      expect((await repo.load()).kind).toBe('blocked')
      await expect(repo.recover()).rejects.toThrow()
      expect(await read('backup')).toEqual(future)
    } finally { repo.close(); db.close() }
  })
})
