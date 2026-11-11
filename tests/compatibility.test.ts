import { UPGRADE } from '../src/content/upgradeIds'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { acceptSpin, freshState, settleSpin, transact } from '../src/game/engine'
import * as costs from '../src/game/costs'
import { decimal, plus } from '../src/game/numbers'
import { SLOT_DEFINITIONS } from '../src/content/catalog'
import type { RulesPolicy } from '../src/content/revisions'
import type { GameState, SlotDefinition, Trace, UpgradeId } from '../src/game/types'
import { decodeSave, encodeSave } from '../src/persistence/codec'
import { migrateRules, migrationPath } from '../src/persistence/rulesMigration'
import { validateSave } from '../src/persistence/schema'
import { SaveRepository } from '../src/persistence/repository'
import { fullBuild , payingRandom } from './fixtures/build'

// A private mutable content fixture simulates a future release; production catalogs stay frozen.
vi.mock('../src/content/catalog',async()=>{const actual=await vi.importActual<typeof import('../src/content/catalog')>('../src/content/catalog');return {...actual,SLOT_DEFINITIONS:structuredClone(actual.SLOT_DEFINITIONS)}})
afterEach(() => vi.restoreAllMocks())
const policy: RulesPolicy = { current: 'rules-5', migrations: [{ from: 'rules-4', to: 'rules-5', refundUpgrades: [UPGRADE.tastyPies, UPGRADE.fasterWheels] }] }
function rich() { const state = freshState(); state.guide.step=10; state.pies = state.lifetimePies = '1000'; state.rotations = state.lifetimeRotations = '1000'; state.wheels[0].level = 1; state.wheels[0].priceRevision='wheel-5'; state.wheels[0].lastUpgradeCost = '300'; return state }
const buy = (s: GameState, upgradeId: UpgradeId = UPGRADE.tastyPies, mode: 1 | 'max' = 1) => transact(s, { type: 'buy-global', upgradeId, mode })

describe('actual paid accounting and explicit price revisions', () => {
  it('keeps returned funding separate when refund rounding makes balance exceed rounded lifetime earnings', () => {
    const pending = acceptSpin(buy(rich()), 0, payingRandom())
    // Independently construct a legitimate earned balance with an outstanding
    // 5-pie payment obscured by the existing 40-digit rounding.
    const state = buy(rich()); state.pies = plus(state.pies, '1e+40'); state.lifetimePies = plus(state.lifetimePies, '1e+40')
    state.pending = pending.pending; state.accepted = 1
    const next = migrateRules(state, policy)
    expect(decimal(next.pies).minus(next.lifetimePies).toString()).toBe('10')
    expect(next.lifetimePies).toBe(state.lifetimePies)
    expect(next.creditedRefunds.pies).toBe('10')
    expect(next.diagnostics).toEqual([])
    expect(decodeSave(encodeSave(next, policy), policy)).toEqual(next)
    expect(migrateRules(next, policy)).toEqual(next)
  })
  it('refuses missing refund metadata in current-schema records', () => {
    const wire = encodeSave(buy(rich())) as unknown as Record<string, unknown>
    delete wire.creditedRefunds
    expect(() => decodeSave(wire)).toThrow(/object/)
  })
  it('records actual Decimal debits when tiny quoted charges round away at enormous balances', () => {
    vi.spyOn(costs, 'globalCost').mockReturnValue({ pies: '1' })
    let state = rich(); state.pies = state.lifetimePies = '1e+41'
    const initial = structuredClone(state)
    for (let i = 0; i < 50; i++) state = buy(state, UPGRADE.luckyWheels)
    expect(state.pies).toBe(initial.pies) // Existing 40-digit debit arithmetic.
    expect(state.upgrades[UPGRADE.luckyWheels]).toBe(50)
    expect(state.upgradeSpending[UPGRADE.luckyWheels]).toEqual({ pies: '0' })
    const revision: RulesPolicy = { current: 'rules-5', migrations: [{ from: 'rules-4', to: 'rules-5', refundUpgrades: [UPGRADE.luckyWheels] }] }
    const next = migrateRules(state, revision)
    expect(next.pies).toBe(initial.pies); expect(next.lifetimePies).toBe(initial.lifetimePies)
    expect(next.upgrades[UPGRADE.luckyWheels]).toBe(0)
    const bulk = buy(initial, UPGRADE.luckyWheels, 'max')
    expect(bulk.upgradeSpending[UPGRADE.luckyWheels]).toEqual({ pies: '50' })
    expect(migrateRules(bulk, revision).pies).toBe(initial.pies)
  })
  it('records discounted multi-currency bulk payments including free levels, then refunds the recorded total', () => {
    const mock = vi.spyOn(costs, 'globalCost').mockImplementation((_id, level) => [{ pies: '7.5', rotations: '2' }, { free: true as const }, { pies: '1.25', rotations: '0.5' }][level])
    const initial = rich(), bought = buy(initial, UPGRADE.tastyPies, 'max')
    expect(bought.upgrades[UPGRADE.tastyPies]).toBe(3)
    expect(bought.upgradeSpending[UPGRADE.tastyPies]).toEqual({ pies: '8.75', rotations: '2.5' })
    expect(bought.pies).toBe('991.25'); expect(bought.rotations).toBe('997.5')
    mock.mockImplementation(() => ({ pies: '999', rotations: '500' }))
    const next = migrateRules(bought, policy)
    expect(next.pies).toBe('1000'); expect(next.rotations).toBe('1000')
    expect(next.upgrades[UPGRADE.tastyPies]).toBe(0); expect(next.upgradeSpending[UPGRADE.tastyPies]).toEqual({})
    expect(next.lifetimePies).toBe(initial.lifetimePies); expect(next.lifetimeRotations).toBe(initial.lifetimeRotations)
    expect(next.accepted).toBe(0); expect(next.settled).toBe(0); expect(next.diagnostics).toEqual([])
    expect(bought.upgrades[UPGRADE.tastyPies]).toBe(3); expect(initial).toEqual(rich())
    expect(migrateRules(next, policy)).toEqual(next)
    expect(decodeSave(encodeSave(next, policy), policy)).toEqual(next)
  })
  it('keeps explicit free purchases distinguishable from missing spend records', () => {
    vi.spyOn(costs, 'globalCost').mockReturnValue({ free: true })
    const bought = buy(rich())
    expect(bought.upgrades[UPGRADE.tastyPies]).toBe(1); expect(bought.upgradeSpending[UPGRADE.tastyPies]).toEqual({})
    const next = migrateRules(bought, policy)
    expect(next.pies).toBe('1000'); expect(next.upgrades[UPGRADE.tastyPies]).toBe(0)
    const wire = encodeSave(bought) as unknown as Record<string, unknown>
    delete wire.upgradeSpending
    expect(() => decodeSave(wire)).toThrow(/spending|object/)
    const malformed = encodeSave(rich())
    Object.assign(malformed.upgradeSpending, { [UPGRADE.tastyPies]: new Date() })
    expect(() => decodeSave(malformed)).toThrow(/object/)
  })
  it('refunds only named IDs and leaves intrinsic slot/wheel progression intact', () => {
    const initial = rich(); initial.pies = initial.lifetimePies = '2000'; initial.rotations=initial.lifetimeRotations='10000'
    let state = buy(buy(initial), UPGRADE.scrumptiousPies)
    state = transact(state, { type: 'upgrade-slot', slotId: 's1' })
    state = transact(state, { type: 'upgrade-wheel', wheelId: 'main' })
    const next = migrateRules(state, policy)
    expect(next.upgrades[UPGRADE.tastyPies]).toBe(0); expect(next.upgrades[UPGRADE.scrumptiousPies]).toBe(1)
    expect(next.upgradeSpending[UPGRADE.scrumptiousPies]).toEqual({ pies: '1000' })
    expect(next.slots).toEqual(state.slots); expect(next.wheels).toEqual(state.wheels)
    expect(next.pies).toBe(String(Number(state.pies) + 5))
  })
  it('does not infer a reset when costs or labels change without an explicit migration', () => {
    const state = buy(rich())
    vi.spyOn(costs, 'globalCost').mockReturnValue({ pies: '500' })
    expect(decodeSave(encodeSave(state))).toEqual({ ...state, last: null })
    expect(migrateRules(state).upgrades[UPGRADE.tastyPies]).toBe(1)
  })
  it('handles consecutive revisions and cannot refund cleared spending a second time', () => {
    const state = buy(rich()), once = migrateRules(state, policy)
    const again = buy(once)
    const third: RulesPolicy = { current: 'rules-6', migrations: [...policy.migrations, { from: 'rules-5', to: 'rules-6', refundUpgrades: [UPGRADE.tastyPies] }] }
    expect(migrateRules(state, third).pies).toBe('1000')
    expect(migrateRules(again, third).pies).toBe('1000')
    expect(migrateRules(migrateRules(again, third), third).pies).toBe('1000')
  })
  it.each([UPGRADE.anotherOne, UPGRADE.multipliers, UPGRADE.additionalWheelSlot] as const)('blocks %s before altering grants, unlocks, capacity, or loadout', id => {
    const state = fullBuild(), before = structuredClone(state)
    expect(() => migrateRules(state, { current: 'rules-5', migrations: [{ from: 'rules-4', to: 'rules-5', refundUpgrades: [id] }] })).toThrow(/retention/)
    expect(state).toEqual(before)
  })
  it('refuses ambiguous, cyclic, duplicate, unknown, and unreachable migration data', () => {
    for (const migrations of [
      [{ from: 'rules-4', to: 'rules-5', refundUpgrades: [UPGRADE.tastyPies, UPGRADE.tastyPies] }],
      [{ from: 'rules-4', to: 'rules-5', refundUpgrades: ['unknown'] }],
      [{ from: 'rules-4', to: 'rules-4', refundUpgrades: [] }],
      [{ from: 'rules-4', to: 'rules-6', refundUpgrades: [] }],
      [{ from: 'rules-4', to: 'rules-6', refundUpgrades: [] }, { from: 'rules-6', to: 'rules-4', refundUpgrades: [] }],
    ]) expect(() => migrationPath('rules-4', { current: 'rules-5', migrations } as RulesPolicy)).toThrow()
    expect(() => migrateRules({ ...rich(), rulesRevision: 'future' }, policy)).toThrow(/unsupported rules/)
  })
})

describe('separate current state and frozen accepted/history interpretation', () => {
  it('settles accepted outcomes and duration across a refund update once', () => {
    const bought = buy(buy(rich()), UPGRADE.fasterWheels), pending = acceptSpin(bought, 10, payingRandom())
    expect(pending.pending!.pies.value).toBe('8'); expect(pending.pending!.durationMs).toBe(2850)
    const wire = encodeSave(pending), updated = decodeSave(wire, policy)
    expect(updated.upgrades[UPGRADE.tastyPies]).toBe(0); expect(updated.upgrades[UPGRADE.fasterWheels]).toBe(0)
    expect(updated.pending).toEqual(pending.pending)
    expect(settleSpin(updated, 2849)).toBe(updated)
    const done = settleSpin(updated, 2850)
    expect(done.pies).toBe('1008'); expect(done.lifetimePies).toBe('1008')
    expect(settleSpin(done, 999999)).toBe(done)
    expect(decodeSave(encodeSave(done, policy), policy).last).toBeNull()
  })
  it('preserves pending/history after current definition values change', () => {
    const pending = acceptSpin(fullBuild(), 0, payingRandom()), wire = encodeSave(pending)
    const definitions = SLOT_DEFINITIONS as Record<string, SlotDefinition>, original = definitions.pie3
    definitions.pie3 = { ...original, name: 'Renamed Current Content', effect: { type: 'resource', value: '99', currency: 'pies' } }
    try {
      const loaded = decodeSave(wire)
      expect(loaded.pending!.landings[0].base).toBe('3')
      const done = settleSpin(loaded, 3000)
      expect(done.pies).toBe('26.47008'); expect(decodeSave(encodeSave(done))).toEqual({ ...done, last: null })
    } finally { definitions.pie3 = original }
  })
  it('validates completed history without current ownership, IDs, labels, prices, or definitions', () => {
    const old = settleSpin(acceptSpin(fullBuild(), 0, payingRandom()), 3000)
    const state = freshState(); state.last = old.last; state.accepted = state.settled = 1
    state.pies = state.lifetimePies = old.pies; state.rotations = state.lifetimeRotations = old.rotations
    state.wheels[0].id = 'new-main'; state.loadout.mainWheelId = 'new-main'
    state.slots.forEach(s => { s.name = 'New Owner Copy' })
    const rename = (t: Trace) => { t.label = 'Different Language'; t.children.forEach(rename) }
    for (const l of state.last!.landings) {
      l.slotDefinitionId = 'retired-slot'; l.wheelDefinitionId = 'retired-wheel'; l.wheelName = 'Old Wheel'; l.slotName = 'Old Slot'
      rename(l.calculation); rename(l.critical.calculation)
    }
    rename(state.last!.pies); rename(state.last!.rotations); rename(state.last!.globalMultiplier)
    vi.spyOn(costs, 'globalCost').mockImplementation(() => { throw new Error('Current price must not be consulted') })
    expect(decodeSave(encodeSave(state))).toEqual({ ...state, last: null })
    expect(validateSave(state).last!.pies.value).toBe('26.47008')
  })
  it('still refuses malformed effects, geometry, sources, arithmetic, units, and future interpretations', () => {
    const valid = settleSpin(acceptSpin(fullBuild(), 0, payingRandom()), 3000)
    const changes: ((s: GameState) => void)[] = [
      s => { s.last!.landings[0].positionCount = 0 },
      s => { s.last!.landings[0].effect = { type: 'resource', value: '100', currency: 'pies' } },
      s => { s.last!.landings[0].critical.hits = 10 },
      s => { s.last!.landings[0].calculation.source = 'unknown' },
      s => { s.last!.landings[0].calculation.unit = 'degrees' },
      s => { s.last!.pies.value = '999' },
      s => { s.last!.rotations.children[0]!.op = 'power' },
    ]
    for (const change of changes) { const state = structuredClone(valid); change(state); expect(() => validateSave(state)).toThrow() }
    const wire = encodeSave(acceptSpin(fullBuild(), 0, payingRandom())); Object.assign(wire.pending!, { v: 99 })
    expect(() => decodeSave(wire)).toThrow(/newer version/)
  })
})

async function fixture(name: string) {
  const factory = new IDBFactory(), repo = new SaveRepository(factory, name)
  await repo.open()
  const db = await new Promise<IDBDatabase>(resolve => { const r = factory.open(name, 1); r.onsuccess = () => resolve(r.result) })
  const read = (key: string) => new Promise<unknown>(resolve => { const tx = db.transaction('saves'), r = tx.objectStore('saves').get(key); tx.oncomplete = () => resolve(r.result) })
  const put = (key: string, value: unknown) => new Promise<void>(resolve => { const tx = db.transaction('saves', 'readwrite'); tx.objectStore('saves').put(value, key); tx.oncomplete = () => resolve() })
  const updated = new SaveRepository(factory, name, policy)
  return { repo, updated, read, put, close: () => { repo.close(); updated.close(); db.close() } }
}
describe('atomic revision coordination and recovery', () => {
  it('refuses fresh creation over a surviving backup, then recovers that backup consistently', async () => {
    const f = await fixture('refund-backup-only')
    try {
      const original = encodeSave(buy(rich()))
      await f.put('backup', original)
      await expect(f.repo.save(freshState(), null)).rejects.toThrow(/recover the existing checkpoint/)
      expect(await f.read('current')).toBeUndefined(); expect(await f.read('backup')).toEqual(original)
      expect((await f.updated.load()).kind).toBe('recovery')
      await f.updated.recover()
      expect(decodeSave(await f.read('current'), policy).pies).toBe('1000')
      expect(await f.read('current')).toEqual(await f.read('backup'))
    } finally { f.close() }
  })
  it('upgrades an older backup without refunding an already-current checkpoint again', async () => {
    const f = await fixture('refund-mixed')
    try {
      const old = buy(rich()), current = migrateRules(old, policy)
      await f.put('current', encodeSave(current, policy)); await f.put('backup', encodeSave(old))
      expect((await f.updated.load()).kind).toBe('ready')
      expect(decodeSave(await f.read('current'), policy)).toEqual(current)
      expect(decodeSave(await f.read('backup'), policy).pies).toBe('1000')
      const next = buy(current)
      await f.updated.save(next, current.revision)
      expect(decodeSave(await f.read('current'), policy).upgradeSpending[UPGRADE.tastyPies]).toEqual({ pies: '5' })
    } finally { f.close() }
  })
  it('preserves malformed spending originals and offers only an independently valid backup', async () => {
    const f = await fixture('refund-malformed')
    try {
      const original = encodeSave(buy(rich())), backup = encodeSave(rich())
      original.upgradeSpending[UPGRADE.tastyPies] = { p: ['-1', 0] }
      await f.put('current', original); await f.put('backup', backup)
      expect((await f.updated.load()).kind).toBe('recovery')
      expect(await f.read('current')).toEqual(original); expect(await f.read('backup')).toEqual(backup)
      expect(await f.read('pre-rules-migration')).toBeUndefined()
      await f.updated.recover()
      expect(decodeSave(await f.read('current'), policy).pies).toBe('1000')
    } finally { f.close() }
  })
  it('migrates both checkpoints once across concurrent loads, then recovers without duplicate refunds', async () => {
    const f = await fixture('refund-checkpoints'), first = buy(rich()), second = buy(first)
    try {
      await f.repo.save(rich(), null); await f.repo.save(first, 0); await f.repo.save(second, 1)
      const results = await Promise.all([f.updated.load(), f.updated.load()])
      for (const loaded of results) expect(loaded.kind === 'ready' && loaded.state?.pies).toBe('1000')
      const current = await f.read('current'), backup = await f.read('backup')
      for (const wire of [current, backup]) { const state = decodeSave(wire, policy); expect(state.rulesRevision).toBe('rules-5'); expect(state.upgrades[UPGRADE.tastyPies]).toBe(0); expect(state.upgradeSpending[UPGRADE.tastyPies]).toEqual({}) }
      expect((await f.updated.load()).kind).toBe('ready'); expect(await f.read('current')).toEqual(current)
      await expect(f.repo.save(buy(second), second.revision)).rejects.toThrow()
      await f.put('current', { corrupt: true })
      expect((await f.updated.load()).kind).toBe('recovery')
      await f.updated.recover()
      const restored = decodeSave(await f.read('current'), policy)
      expect(restored.pies).toBe('1000')
      await expect(f.updated.recover()).rejects.toThrow(/readable again/)
      expect(await f.read('backup')).toEqual(await f.read('current'))
    } finally { f.close() }
  })
  it('rolls back refund, level, spending, revision, backup and archive when a migration write fails', async () => {
    const f = await fixture('refund-fault'), state = buy(rich())
    try {
      await f.repo.save(rich(), null); await f.repo.save(state, 0)
      const current = await f.read('current'), backup = await f.read('backup'), originalPut = IDBObjectStore.prototype.put
      const fault = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function(this: IDBObjectStore, value, key) {
        if (key === 'backup') throw new DOMException('Simulated migration failure', 'QuotaExceededError')
        return originalPut.call(this, value, key)
      })
      try { await expect(f.updated.load()).rejects.toThrow(/Simulated migration failure/) } finally { fault.mockRestore() }
      expect(await f.read('current')).toEqual(current); expect(await f.read('backup')).toEqual(backup); expect(await f.read('pre-rules-migration')).toBeUndefined()
      const loaded = await f.updated.load()
      expect(loaded.kind === 'ready' && loaded.state?.pies).toBe('1000')
    } finally { f.close() }
  })
  it('recovers an old pending backup through a price update and settles its accepted reward once', async () => {
    const f = await fixture('refund-pending'), state = acceptSpin(buy(rich()), 0, payingRandom())
    try {
      await f.put('current', { broken: true }); await f.put('backup', encodeSave(state))
      expect((await f.updated.load()).kind).toBe('recovery')
      await f.updated.recover()
      const recovered = decodeSave(await f.read('current'), policy)
      expect(recovered.pies).toBe('1000'); expect(recovered.pending).toEqual(state.pending)
      const done = settleSpin(recovered, 3000)
      await f.updated.save(done, recovered.revision)
      const loaded = await f.updated.load()
      expect(loaded.kind === 'ready' && loaded.state?.pies).toBe('1008')
      if (loaded.kind === 'ready') expect(settleSpin(loaded.state!, 9999)).toEqual({ ...done, last: null })
    } finally { f.close() }
  })
  it('protects unknown newer current and backup revisions without applying a partial migration', async () => {
    const f = await fixture('refund-newer')
    try {
      const original = encodeSave(buy(rich())), unknown = { ...original, rulesRevision: 'future-rules' }
      for (const [current, backup] of [[original, unknown], [unknown, original], [original, { ...original, version: 999 }]]) {
        await f.put('current', current); await f.put('backup', backup)
        expect((await f.updated.load()).kind).toBe('blocked')
        await expect(f.updated.recover()).rejects.toThrow()
        expect(await f.read('current')).toEqual(current); expect(await f.read('backup')).toEqual(backup)
      }
    } finally { f.close() }
  })
})
