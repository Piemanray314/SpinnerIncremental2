import { describe, expect, it } from 'vitest'
import { acceptSpin, freshState, settleSpin } from '../src/game/engine'
import { fullBuild , payingRandom } from './fixtures/build'
import { createSlot } from '../src/game/entities'
import { decodeSave, encodeSave } from '../src/persistence/codec'
import { validateSave } from '../src/persistence/schema'
import { expression } from '../src/presentation/calculations'
import {compactTrace} from './fixtures/traces'
import type { GlobalUpgrades, Trace } from '../src/game/types'


describe('explicit typed save contracts', () => {
  it('round-trips fresh, pending, completed, huge, and higher-tier owned state', () => {
    const s = fullBuild(); s.pies = s.lifetimePies = '1e+150000'
    const spare = createSlot('s8', 'pie1'); spare.tier = 3; spare.level = 101; s.slots.push(spare); s.inventory.push(spare.id); s.nextSlot = 9
    const pending = acceptSpin(s, 1000, payingRandom())
    for (const state of [freshState(), s, pending, settleSpin(pending, 3000)]) expect(decodeSave(encodeSave(state))).toEqual({ ...state, last: null })
  })
  it('assigns explicit meanings to every production calculation term', () => {
    const spin = acceptSpin(fullBuild(), 0, payingRandom()).pending!
    const check = (trace: Trace) => { expect(trace.term).not.toBe('literal'); trace.children.forEach(check) }
    for (const trace of [spin.pies, spin.rotations, spin.globalMultiplier, ...spin.landings.flatMap(l => [l.calculation, l.critical.calculation])]) check(trace)
  })
  it('does not interpret a non-economic extension field named value as currency', () => {
    const state = freshState()
    Object.assign(state.slots[0], { value: 'a non-economic label' })
    Object.assign(state, { value: 'compact', futurePreference: { value: 'compact' } })
    const wire = encodeSave(state)
    expect(wire.slots[0]).not.toHaveProperty('value') // Explicitly outside this version's contract.
    Object.assign(wire.slots[0], { value: 'another non-economic label' })
    Object.assign(wire, { value: { value: 'compact' } })
    expect(decodeSave(wire)).toEqual(freshState())
  })
  it('rejects malformed encodings, trace meanings, arity, cycles, and oversized ignored fields', () => {
    const wire = encodeSave(acceptSpin(freshState(), 0, payingRandom()))
    const amount = structuredClone(wire); Object.assign(amount, { pies: '0' })
    expect(() => decodeSave(amount)).toThrow(/mantissa/)
    const meaning = acceptSpin(freshState(), 0, payingRandom()); meaning.pending!.pies.term = 'literal'
    expect(() => encodeSave(meaning)).toThrow(/reward/)
    const arity = acceptSpin(freshState(), 0, payingRandom()); (arity.pending!.pies.children as unknown as Trace[]).pop()
    expect(() => encodeSave(arity)).toThrow()
    const sparse = structuredClone(wire); sparse.pending!.l[0].w = Array(5) as [string, string, string, string, number]
    expect(() => decodeSave(sparse)).toThrow()
    const cycle = structuredClone(wire); Object.assign(cycle, { ignored: cycle })
    expect(() => decodeSave(cycle)).toThrow(/limits/)
    expect(() => decodeSave({ ...wire, ignored: Array(10001) })).toThrow(/Oversized/)
    let deep: unknown = 'end'
    for (let i = 0; i < 258; i++) deep = { ignored: deep }
    expect(() => decodeSave({ ...wire, ignored: deep })).toThrow(/limits/)
  })
  it('treats labels as copy while retaining semantic, source, target, and unit validation', () => {
    const state = acceptSpin(fullBuild(), 0, payingRandom())
    const rename = (trace: Trace) => { trace.label = 'Localized arbitrary copy'; trace.children.forEach(rename) }
    const spin = state.pending!
    spin.upgrades = Object.fromEntries(Object.entries(spin.upgrades).reverse()) as GlobalUpgrades
    for (const trace of [spin.pies, spin.rotations, spin.globalMultiplier, ...spin.landings.flatMap(l => [l.calculation, l.critical.calculation])]) rename(trace)
    const loaded = decodeSave(encodeSave(state))
    expect(loaded.pending!.pies.value).toBe(spin.pies.value)
    expect(expression(loaded.pending!.pies)).toBe(expression(spin.pies))
    expect(loaded.pending!.landings.map(l => [l.wheelId, l.currency, l.effect])).toEqual(spin.landings.map(l => [l.wheelId, l.currency, l.effect]))
    expect(settleSpin(state, 3000).pies).toBe('26.47008')
    const corrupt = structuredClone(state); corrupt.pending!.pies.children[0]!.currency = 'rotations'
    expect(() => validateSave(corrupt)).toThrow(/reward/)
  })
})

describe('hand-calculated reward examples', () => {
  it.each([['add', 'multiply', '26.47008'], ['multiply', 'add', '20.328']] as const)('preserves %s then %s ordering', (first, second, expected) => {
    const s = fullBuild(); s.loadout.supportWheelIds = [first, second]
    const spin = acceptSpin(s, 0, payingRandom()).pending!
    // Main 3×2 = 6; supports +2.4×1.4 = +3.36 and ×(2.02×1.4) = ×2.828.
    expect(spin.pies.value).toBe(expected)
    expect(spin.rotations.value).toBe('9.908333333333333333333333333333333333333') // (1377 + 1098 + 1092) / 360.
    expect(expression(compactTrace(spin.pies))).toBe(first === 'add' ? '(((3 × 2) + (2.4 × 1.4)) × (2.02 × 1.4))' : '(((3 × 2) × (2.02 × 1.4)) + (2.4 × 1.4))')
  })
})
