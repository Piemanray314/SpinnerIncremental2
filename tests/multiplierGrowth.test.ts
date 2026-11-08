import { describe, expect, it } from 'vitest'
import legacy from './fixtures/multiplierV9.json'
import { intrinsicSlotValue, intrinsicSlotValueV1 } from '../src/game/itemMath'
import { acceptSpin, settleSpin, transact } from '../src/game/engine'
import { slotCalculation, slotValue } from '../src/game/trace'
import { decodeSave, encodeSave } from '../src/persistence/codec'
import { fullBuild, payingRandom } from './fixtures/build'

describe('corrected multiplier growth and retained accepted payouts', () => {
  it('uses q/100 for multipliers while addition keeps q/5', () => {
    // At b=2.2, q=2, L=38 the floored growth terms are 57 (multiply) and 68 (add).
    expect(intrinsicSlotValue('2.2', 'multiply', 38, 2)).toBe('4.708') // 2.2 + .044 × 57.
    expect(intrinsicSlotValue('2.2', 'add', 38, 2)).toBe('62.04') // 2.2 + .88 × 68.
    expect(intrinsicSlotValue('2', 'multiply', 1, 16)).toBe('83.92') // 2 + .32 × 256.
    expect(intrinsicSlotValue('2', 'add', 1, 16)).toBe('1640.4')
    expect(intrinsicSlotValueV1('2.2', 'multiply', 38, 2)).toBe('52.36')
  })
  it('uses the correction for owned previews and wheel evaluation without changing purity effects', () => {
    const state = fullBuild(), slot = state.slots.find(s => s.id === 's7')!
    Object.assign(slot, { baseValue: '2.2', quality: 2, purity: 2, level: 38 })
    expect(slotValue(state, slot.id)).toBe('4.708')
    expect(slotValue(state, slot.id, 'multiply')).toBe('6.5912')
    slot.purity = 5
    expect(slotValue(state, slot.id)).toBe('4.708')
    expect(slotCalculation(slot, 1, state.upgrades, 'rotations', 'Support').value).toBe('6.5912')
  })
  it('round-trips new format-11 spins and settles exactly once', () => {
    const state = acceptSpin(fullBuild(), 1000, payingRandom()), wire = encodeSave(state)
    expect(wire.pending!.v).toBe(11)
    expect(state.pending!.pies.value).toBe('26.47008') // (6+3.36) × (2.02×1.4).
    expect(decodeSave(wire)).toEqual(state)
    const done = settleSpin(decodeSave(wire), 4000)
    expect(done.pies).toBe('26.47008')
    expect(settleSpin(done, 99999)).toBe(done)
    const changed = transact({ ...state, pies: '1000000', lifetimePies: '1000000' }, { type: 'upgrade-slot', slotId: 's7', mode: 1 })
    expect(changed.pending).toEqual(state.pending)
  })
  it('preserves a captured format-9 payout through reload, then uses the correction next spin', () => {
    const original = structuredClone(legacy), state = decodeSave(original)
    expect(state.pending!.calculationVersion).toBe(9)
    expect(state.pending!.landings[2].value).toBe('3.36')
    expect(state.pending!.pies.value).toBe('31.4496')
    expect(decodeSave(encodeSave(state))).toEqual(state)
    const done = settleSpin(decodeSave(encodeSave(state)), 4000)
    expect(done.pies).toBe('31.4496')
    expect(settleSpin(done, 99999)).toBe(done)
    expect(acceptSpin(done, 5000, payingRandom()).pending!.pies.value).toBe('26.47008')
    expect(original).toEqual(legacy)
  })
  it('rejects reinterpreted payouts and protects unknown future formats', () => {
    const old = structuredClone(legacy)
    old.pending!.v = 10
    expect(() => decodeSave(old)).toThrow()
    const wire = encodeSave(acceptSpin(fullBuild(), 1000, payingRandom()))
    wire.pending!.v = 9
    expect(() => decodeSave(wire)).toThrow()
    Object.assign(wire.pending!, { v: 12 })
    expect(() => decodeSave(wire)).toThrow(/newer version/)
  })
})
