import {slotCost} from './fixtures/itemPricing'
import {traceLeaves} from './fixtures/traces'
import { UPGRADE } from '../src/content/upgradeIds'
import { expression } from '../src/presentation/calculations'
import { formatNumber } from '../src/presentation/numbers'
import { fullBuild as freshState , payingRandom } from './fixtures/build'
import { describe, expect, it, vi } from 'vitest'
import { acceptSpin, settleSpin, transact } from '../src/game/engine'
import { amount, decimal, isAmount, plus } from '../src/game/numbers'
import { criticalCalculation, slotCalculation, slotValue, spinDuration } from '../src/game/trace'
import { globalCost, quotePurchase, wheelCost } from '../src/game/costs'
import * as costs from '../src/game/costs'
import { validateSave } from '../src/persistence/schema'
import { freshUpgrades } from '../src/content/upgrades'

const spin = (sample = 0.3) => settleSpin(acceptSpin(freshState(), 1000, payingRandom(sample)), 3000)
function rich() {
  const s = freshState()
  s.pies = s.lifetimePies = '1e+100'
  s.rotations = s.lifetimeRotations = '1e+100'
  return s
}
describe('atomic gameplay and independent bonuses', () => {
  it('starts fixture slots/wheels at Level 1 and global effect upgrades at 0', () => {
    const s = freshState()
    expect(s.wheels[0].slots.map(id => slotValue(s, id))).toEqual(['1', '3', '1', '3'])
    expect(slotValue(s, 's2', 'main')).toBe('6')
    expect(s.inventory).toEqual(['s5'])
    expect(s.wheels.map(w => w.level)).toEqual([1, 1, 1])
    expect([UPGRADE.tastyPies,UPGRADE.scrumptiousPies,UPGRADE.economicBoom,UPGRADE.fasterWheels,UPGRADE.luckyWheels,UPGRADE.powerWheels].map(id=>s.upgrades[id])).toEqual([0, 0, 0, 0, 0, 0])
    expect(validateSave(s)).toEqual(s)
  })
  it('rejects overlapping spins and never awards early or twice', () => {
    const pending = acceptSpin(freshState(), 1000, payingRandom())
    expect(() => acceptSpin(pending, 9000, () => 0)).toThrow('already running')
    expect(settleSpin(pending, 2999.999)).toBe(pending)
    const done = settleSpin(pending, 3000)
    expect(done.pies).toBe('26.47008')
    expect(done.lifetimePies).toBe('26.47008')
    expect(settleSpin(done, 9999999)).toBe(done)
    expect(done.settled).toBe(1)
  })
  it('snapshots outcomes while permitting upgrades and blocking active loadout changes', () => {
    const state = acceptSpin(rich(), 1000, payingRandom()), before = JSON.stringify(state)
    for (const action of [{ type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 1 }, { type: 'upgrade-wheel', wheelId: 'main' }, { type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 1 }, { type: 'remove-wheel', wheelId: 'add' }] as const) {if(action.type==='remove-wheel')expect(()=>transact(state,action)).toThrow('Finish the spin');else expect(transact(state,action).pending).toEqual(state.pending)}
    expect(JSON.stringify(state)).toBe(before)
    const setting = transact(state, { type: 'wheel-results', enabled: false })
    expect(setting.pending).toEqual(state.pending)
    expect(setting.showWheelResults).toBe(false)
  })
  it('pays rotations from exact actual travel, independent of criticals', () => {
    const done = spin(), travel = done.last!.landings.reduce((n, l) => n.plus(l.travel), decimal(0))
    expect(done.rotations).toBe(amount(travel.div(360)))
    expect(done.rotations).toBe('9.908333333333333333333333333333333333333')
    expect(done.last!.landings[0].travel).toBe(1377)
    const critical = acceptSpin(freshState(), 0, payingRandom(.3,0))
    expect(settleSpin(critical, 3000).rotations).toBe(done.rotations)
    expect(settleSpin(critical, 3000).pies).toBe('211.76064')
  })
  it('applies supports in loadout order', () => {
    const reordered = transact(freshState(), { type: 'reorder', wheelId: 'multiply', direction: -1 })
    const done = settleSpin(acceptSpin(reordered, 0, payingRandom()), 3000)
    expect(spin().pies).toBe('26.47008')
    expect(done.pies).toBe('20.328')
    expect(done.rotations).toBe(spin().rotations)
  })
  it('preserves historical traces after individual and global purchases', () => {
    let state = spin()
    state.rotations = '2000'
    state.lifetimeRotations = '2600'
    const history = structuredClone(state.last), lifetime = state.lifetimePies
    state = transact(state, { type: 'upgrade-slot', slotId: 's2' })
    state = transact(state, { type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 1 })
    state = transact(state, { type: 'upgrade-wheel', wheelId: 'main' })
    expect(state.last).toEqual(history)
    expect(state.lifetimePies).toBe(lifetime)
    expect(state.slots[1].level).toBe(2)
    expect(slotValue(state, 's2', 'main')).toBe('28')
    expect(validateSave(state)).toEqual(state)
  })
  it('keeps quality-level value, type flat, type multipliers and wheel factors separate', () => {
    const state = rich(), slot = state.slots[1]
    slot.level = 6
    state.upgrades[UPGRADE.tastyPies] = 3; state.upgrades[UPGRADE.scrumptiousPies] = 1; state.upgrades[UPGRADE.economicBoom] = 2
    const trace = slotCalculation(slot, 3, state.upgrades)
    // floor(6 × 1.05^1.55) = 6; (3 × 6 + 3) × 2 × 1.4 × 8.
    expect(trace.value).toBe('470.4')
    const leaves = traceLeaves(trace)
    expect(leaves.find(t => t.term === 'slot.intrinsic')?.value).toBe('18')
    expect(leaves.find(t => t.term === 'slot.individualFlat')).toBeUndefined()
    expect(leaves.find(t => t.term === 'slot.tastyFlat')?.value).toBe('3')
    expect(leaves.find(t => t.term === 'slot.economicScale')?.value).toBe('1.4')
    expect(expression(trace)).toContain('×')
    state.upgrades[UPGRADE.economicBoom] = 5
    expect(slotCalculation(slot, 3, state.upgrades).value).toBe('672')
  })
  it('uses quality-level support magnitude and 1.4 per Support wheel level', () => {
    const s = rich(), slot = s.slots[6]
    slot.level = 4
    expect(slotCalculation(slot, 2, s.upgrades, 'pies', 'Support').value).toBe('4.0768')
    s.upgrades[UPGRADE.economicBoom] = 5; s.upgrades[UPGRADE.scrumptiousPies] = 1; s.upgrades[UPGRADE.tastyPies] = 3
    expect(slotCalculation(slot, 2, s.upgrades, 'pies', 'Support').value).toBe('4.0768')
  })
  it('spends only the quoted currency while keeping lifetime totals', () => {
    const state = spin(); state.rotations = '2010.225'; state.lifetimeRotations = '2610.225'
    const next = transact(state, { type: 'upgrade-wheel', wheelId: 'main' })
    expect(next.rotations).toBe('910.225'); expect(next.pies).toBe('26.47008')
    expect(next.lifetimeRotations).toBe(state.lifetimeRotations)
    expect(next.wheels[0].level).toBe(2); expect(next.wheels[0].lastUpgradeCost).toBe('1100')
    expect(validateSave(next)).toEqual(next)
  })
  it('rejects invalid/insufficient purchases without mutating input', () => {
    const state = freshState(), original = JSON.stringify(state)
    expect(() => transact(state, { type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 1 })).toThrow('afford')
    expect(() => transact(state, { type: 'upgrade-slot', slotId: 'missing' })).toThrow()
    expect(() => transact(state, { type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 100 })).toThrow('afford')
    expect(JSON.stringify(state)).toBe(original)
  })
  it('rejects invalid randomness without consuming input', () => {
    for (const value of [1, -0.1, NaN, Infinity]) expect(() => acceptSpin(freshState(), 0, () => value)).toThrow('Random')
    let calls = 0
    expect(() => acceptSpin(freshState(), 0, () => calls++ === 0 ? 0.3 : NaN)).toThrow('Random')
  })
  it('checks wheel snapshots, critical metadata and payout trees before settlement', () => {
    const pending = acceptSpin(freshState(), 0, payingRandom())
    const badTrace = structuredClone(pending); badTrace.pending!.pies.value = '100'
    expect(() => settleSpin(badTrace, 3000)).toThrow('REWARD_TRACE')
    const badSlot = structuredClone(pending); badSlot.pending!.landings[0].value = '100'
    expect(() => settleSpin(badSlot, 3000)).toThrow('LANDING_VALUE')
    const badCritical = structuredClone(pending); badCritical.pending!.landings[0].critical.hits = 5
    expect(() => settleSpin(badCritical, 3000)).toThrow('CRITICAL_RESULT')
  })
})
describe('approved upgrade prices and bulk transactions', () => {
  it('uses the purchased level for the next individual price', () => {
    expect([1, 2, 3, 4].map(x => slotCost(x).pies)).toEqual(['2', '3', '5', '7'])
    expect([0, 1, 2, 3].map(x => wheelCost(x).rotations)).toEqual(['400', '1100', '3900', '12500'])
    expect(globalCost(UPGRADE.tastyPies, 0)).toEqual({ pies: '5' })
    expect(globalCost(UPGRADE.tastyPies, 1)).toEqual({ pies: '50' })
    expect(globalCost(UPGRADE.tastyPies, 2)).toEqual({ pies: '250' })
    expect(globalCost(UPGRADE.luckyWheels, 1)).toEqual({ pies: '10' })
    expect(globalCost(UPGRADE.luckyWheels, 2)).toEqual({ pies: '33' })
    expect(globalCost(UPGRADE.fasterWheels, 0)).toEqual({ pies: '1' })
    expect(globalCost(UPGRADE.powerWheels, 2)).toEqual({ rotations: '10000' })
  })
  it('floors small formula fractions but retains large fractional prices', () => {
    const large = globalCost(UPGRADE.luckyWheels, 12).pies!
    expect(decimal(large).gt('1e6')).toBe(true)
    expect(decimal(large).isInteger()).toBe(false)
    expect(decimal(slotCost(93).pies!).isInteger()).toBe(true)
    expect(decimal(wheelCost(12).rotations!).isInteger()).toBe(true)
  })
  it('sums consecutive list costs and buys only affordable levels atomically', () => {
    const s = freshState(); s.pies = s.lifetimePies = '54'
    let next = transact(s, { type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 10 })
    expect(next.upgrades[UPGRADE.tastyPies]).toBe(1); expect(next.pies).toBe('49')
    s.pies = s.lifetimePies = '55'
    next = transact(s, { type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 'max' })
    expect(next.upgrades[UPGRADE.tastyPies]).toBe(2); expect(next.pies).toBe('0')
    const all = transact(rich(), { type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 100 })
    expect(all.upgrades[UPGRADE.tastyPies]).toBe(3)
    expect(() => transact(all, { type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 1 })).toThrow('Maximum')
  })
  it('quotes joint currency requirements without spending either one prematurely', () => {
    const cost = () => ({ pies: '5', rotations: '3' })
    expect(quotePurchase({ pies: '10', rotations: '5' }, 0, 100, 'max', cost)).toMatchObject({ count: 1, costs: { pies: '5', rotations: '3' } })
    expect(quotePurchase({ pies: '4', rotations: '100' }, 0, 100, 10, cost).count).toBe(0)
  })
  it('commits a multi-currency purchase atomically in an isolated cost fixture', () => {
    const original = costs.globalCost
    const prices = [{ pies: '5', rotations: '3' }, { pies: '50', rotations: '30' }, { pies: '250', rotations: '150' }]
    const fixture = vi.spyOn(costs, 'globalCost').mockImplementation((id, level) => id === UPGRADE.tastyPies ? prices[level] : original(id, level))
    try {
      const s = freshState(); s.wheels.forEach(w => { w.level = 0; w.lastUpgradeCost = '0' }); s.pies = s.lifetimePies = '6'; s.rotations = s.lifetimeRotations = '2'
      const before = JSON.stringify(s)
      expect(() => transact(s, { type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 'max' })).toThrow('afford')
      expect(JSON.stringify(s)).toBe(before)
      s.rotations = s.lifetimeRotations = '3'
      const next = transact(s, { type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 'max' })
      expect(next.pies).toBe('1'); expect(next.rotations).toBe('0'); expect(next.upgrades[UPGRADE.tastyPies]).toBe(1)
      expect(next.lifetimePies).toBe('6'); expect(next.lifetimeRotations).toBe('3')
    } finally { fixture.mockRestore() }
  })
  it('makes wheel Buy Max equivalent to repeated Buy 1', () => {
    const s = freshState(); s.rotations = s.lifetimeRotations = '10000'
    const max = transact(s, { type: 'upgrade-wheel', wheelId: 'main', mode: 'max' })
    let one = s
    while (decimal(one.rotations).gte(wheelCost(one.wheels[0].level).rotations!)) one = transact(one, { type: 'upgrade-wheel', wheelId: 'main' })
    expect(max.wheels).toEqual(one.wheels); expect(max.rotations).toBe(one.rotations)
    expect(validateSave(max)).toEqual(max)
  })
  it('has no wheel level cap and finishes large-scale Max quoting', () => {
    const s = rich(); s.rotations = s.lifetimeRotations = '1e+1000'
    const next = transact(s, { type: 'upgrade-wheel', wheelId: 'main', mode: 'max' })
    expect(next.wheels[0].level).toBeGreaterThan(50)
    expect(validateSave(next)).toEqual(next)
  })
})
describe('critical probabilities and spin duration', () => {
  it.each([[0, 0, 0], [1, 0.009, 1], [1, 0.01, 0], [100, 0.999, 1], [250, 0.499, 3], [250, 0.5, 2], [300, 0.9, 3]])('resolves %s%% at roll %s into %s hits', (level, roll, hits) => {
    const result = criticalCalculation('wheel', level, freshUpgrades(), roll)
    expect(result.hits).toBe(hits)
    expect(result.calculation.value).toBe(amount(decimal(2).pow(hits)))
  })
  it('adds wheel and Lucky chance, compounds Power and stacks independent wheel factors', () => {
    const upgrades = { ...freshUpgrades(), [UPGRADE.luckyWheels]: 50, [UPGRADE.powerWheels]: 2 }
    const critical = criticalCalculation('w', 100, upgrades, 0.49)
    expect(critical.chance).toBe(150); expect(critical.hits).toBe(2)
    expect(critical.calculation.value).toBe('5.8564')
    const s = freshState(); s.upgrades = upgrades
    const pending = acceptSpin(s, 0, payingRandom())
    const done = settleSpin(pending, 3000)
    expect(done.last!.globalMultiplier.value).toBe('14.172488')
    expect(done.pies).toBe('375.14689115904')
  })
  it('reaches the one-second floor first at Level 22 and snapshots duration', () => {
    const u = freshUpgrades()
    expect(spinDuration(u)).toBe(3000)
    u[UPGRADE.fasterWheels] = 21; expect(spinDuration(u)).toBeGreaterThan(1000)
    u[UPGRADE.fasterWheels] = 22; expect(spinDuration(u)).toBe(1000)
    const s = rich(); s.upgrades[UPGRADE.fasterWheels] = 22
    expect(acceptSpin(s, 0, payingRandom()).pending!.durationMs).toBe(1000)
  })
})
describe('large amounts and display', () => {
  it('keeps decimal currency arithmetic beyond native number limits', () => {
    expect(plus('0.1', '0.2')).toBe('0.3')
    expect(plus('1e+1000', '1e+1000')).toBe('2e+1000')
    for (const v of ['Infinity', 'NaN', '-1', '01', '1.0', '', 1, null]) expect(isAmount(v)).toBe(false)
    expect(() => amount('1e1000000000000001')).toThrow('NUMERIC_RANGE')
    expect(() => amount(decimal('1e-1000000000000000').mul('1e-1000000000000000'))).toThrow('NUMERIC_RANGE')
  })
  it('rounds only display values and uses three significant figures for millions', () => {
    expect(formatNumber('19.25')).toBe('19')
    expect(formatNumber('999999.6')).toBe('1.00e+6')
    expect(formatNumber('1234567')).toBe('1.23e+6')
    expect(formatNumber('123456789e+1000')).toBe('1.23e+1008')
    expect(spin().rotations).toBe('9.908333333333333333333333333333333333333')
  })
})
