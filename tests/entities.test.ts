import {RuleRejection,ConfigurationError} from '../src/game/errors'
import {slotCost} from './fixtures/itemPricing'
import { fullBuild as freshState , payingRandom } from './fixtures/build'
import { describe, expect, it, vi } from 'vitest'
import { acceptSpin, settleSpin, transact } from '../src/game/engine'
import { activeWheels, createSlot, createWheel, maxSlotLevel, replacementProblem, wheelCapacity, slotPlacement, usedCapacity } from '../src/game/entities'
import { slotCalculation } from '../src/game/trace'
import { amount, decimal } from '../src/game/numbers'
import { validateSave } from '../src/persistence/schema'

// Isolated module fixture: production definitions remain readonly and unchanged.
vi.mock('../src/content/catalog', async importOriginal => {
  const original = await importOriginal<typeof import('../src/content/catalog')>()
  return { ...original,
    SLOT_DEFINITIONS: { ...original.SLOT_DEFINITIONS,
      'rotation-fixture': { ...original.SLOT_DEFINITIONS.pie1, id: 'rotation-fixture', effect: { type: 'resource', currency: 'rotations', value: '10' } },
      'modifier-fixture': { ...original.SLOT_DEFINITIONS.pie1, id: 'modifier-fixture', levelRule: 'none', effect: { type: 'modifier', value: '7' } },
    },
    WHEEL_DEFINITIONS: { ...original.WHEEL_DEFINITIONS,
      'capacity-fixture': { ...original.WHEEL_DEFINITIONS['pie-frame'], id: 'capacity-fixture', maxSlots: 4, maxCapacity: 1 },
    },
  }
})

describe('entity identities, names and owned placements', () => {
  it('rejects unknown and inherited-property definitions', () => {
    for (const id of ['missing', '__proto__', 'toString']) {
      expect(() => createSlot('s8', id)).toThrow('Unknown slot definition')
      expect(() => createWheel('new-frame', id)).toThrow('Unknown wheel definition')
    }
  })
  it('uses loadout references rather than array order, names or meaningful IDs', () => {
    const s = freshState(), ids = ['frame-a', 'frame-b', 'frame-c']
    s.wheels.forEach((w, i) => { w.id = ids[i]; w.name = 'Same Name' })
    s.slots.forEach(slot => { slot.name = 'Duplicate Slot' })
    s.loadout = { mainWheelId: ids[0], supportWheelIds: ids.slice(1) }; s.wheels.reverse()
    expect(validateSave(s)).toEqual(s)
    expect(activeWheels(s).map(w => w.id)).toEqual(ids)
    const done = settleSpin(acceptSpin(s, 0, payingRandom()), 3000)
    expect(done.pies).toBe('26.47008')
    expect(done.last!.landings.map(l => l.wheelName)).toEqual(['Same Name', 'Same Name', 'Same Name'])
  })
  it('swaps slots reversibly and preserves individual names and upgrades', () => {
    const s = freshState(); s.pies = s.lifetimePies = '10'
    s.slots[4].name = 'My Spare'
    const upgraded = transact(s, { type: 'upgrade-slot', slotId: 's5' })
    const moved = transact(upgraded, { type: 'swap', wheelId: 'main', position: 0, inventorySlotId: 's5' })
    expect(moved.wheels[0].slots[0]).toBe('s5')
    expect(moved.inventory).toEqual(['s1'])
    expect(moved.slots[4]).toMatchObject({ name: 'My Spare', level: 2 })
    const back = transact(moved, { type: 'swap', wheelId: 'main', position: 0, inventorySlotId: 's1' })
    expect(back.slots).toEqual(upgraded.slots); expect(back.inventory).toEqual(upgraded.inventory)
    expect(validateSave(back)).toEqual(back)
  })
  it('exchanges active supports atomically, retaining mounted slots', () => {
    const s = freshState()
    const next = transact(s, { type: 'swap-wheel', activeWheelId: 'add', selectedWheelId: 'multiply' })
    expect(next.loadout.supportWheelIds).toEqual(['multiply', 'add'])
    expect(next.wheels).toEqual(s.wheels)
    expect(validateSave(next)).toEqual(next)
    expect(() => transact(s, { type: 'swap-wheel', activeWheelId: 'main', selectedWheelId: 'add' })).toThrow('fit')
  })
  it('returns mounted slots when unequipping a support and re-equips its empty frame freely', () => {
    const s = freshState()
    const removed = transact(s, { type: 'remove-wheel', wheelId: 'add' })
    expect(removed.wheels[1].slots.every(id=>id===null)).toBe(true); expect(removed.inventory).toEqual([...s.inventory,'s6'])
    expect(slotPlacement(removed, 's6')).toBe('Not Equipped')
    expect(slotPlacement(removed, 's7')).toBe('Equipped in Basic Support')
    expect(slotPlacement(removed, 's5')).toBe('Not Equipped')
    expect(() => transact(removed, { type: 'remove-wheel', wheelId: 'main' })).toThrow('cannot be removed')
    let empty = transact(removed, { type: 'remove-wheel', wheelId: 'multiply' })
    expect(activeWheels(empty)).toHaveLength(1)
    empty = transact(empty, { type: 'add-wheel', wheelId: 'add' })
    expect(empty.loadout.supportWheelIds).toEqual(['add'])
    expect(validateSave(empty)).toEqual(empty)
    expect(() => transact(empty, { type: 'add-wheel', wheelId: 'add' })).toThrow('inactive')
  })
  it('replaces equipped wheels and returns outgoing slots to inventory', () => {
    const s = freshState()
    s.wheels.push(createWheel('other-main', 'pie-frame'))
    const next = transact(s, { type: 'swap-wheel', activeWheelId: 'main', selectedWheelId: 'other-main', confirmedSlots:s.wheels[0].slots })
    expect(next.loadout.mainWheelId).toBe('other-main')
    expect(next.wheels[0].slots).toEqual([null,null,null,null]);expect(next.inventory).toEqual([...s.inventory,'s1','s2','s3','s4'])
    expect(slotPlacement(next, 's1')).toBe('Not Equipped')
    expect(validateSave(next)).toEqual(next)
    const restored = transact(next, { type: 'swap-wheel', activeWheelId: 'other-main', selectedWheelId: 'main' })
    expect(restored.loadout).toEqual(s.loadout)
  })
})
describe('slot limits, separate capacity budgets, empty landings and future fixtures', () => {
  it.each([1, 2, 3])('caps tier %i at tier × 100 with atomic Max', tier => {
    const s = freshState(), slot = s.slots[0]
    slot.tier = tier; slot.level = tier * 100 - 1
    s.pies = s.lifetimePies = amount(decimal(slotCost(slot.level).pies!).times(2))
    expect(maxSlotLevel(slot)).toBe(tier * 100)
    const next = transact(s, { type: 'upgrade-slot', slotId: slot.id, mode: 'max' })
    expect(next.slots[0].level).toBe(tier * 100)
    expect(() => transact(next, { type: 'upgrade-slot', slotId: slot.id })).toThrow('Maximum')
    expect(validateSave(next)).toEqual(next)
  })
  it('spins an entirely empty loadout for travel without critical hits', () => {
    let s = freshState()
    for (const w of activeWheels(s)) for (let position = 0; position < w.slots.length; position++) if(w.slots[position]!==null)s = transact(s, { type: 'remove-slot', wheelId: w.id, position })
    const done = settleSpin(acceptSpin(s, 0, () => 0), 3000)
    expect(done.pies).toBe('0'); expect(Number(done.rotations)).toBeGreaterThan(0)
    expect(done.inventory).toHaveLength(7)
    expect(done.last!.landings.every(l => l.critical.hits === 0)).toBe(true)
    expect(done.last!.globalMultiplier.value).toBe('1')
    expect(validateSave(done)).toEqual(done)
  })
  it('treats empty multiply as no operation rather than multiplication by zero', () => {
    let s = transact(freshState(), { type: 'remove-slot', wheelId: 'main', position: 1 })
    expect(settleSpin(acceptSpin(s, 0, payingRandom()), 3000).pies).toBe('9.50208')
    s = transact(s, { type: 'remove-slot', wheelId: 'multiply', position: 0 })
    const done = settleSpin(acceptSpin(s, 0, payingRandom()), 3000)
    expect(done.pies).toBe('3.36')
    expect(validateSave(done)).toEqual(done)
  })
  it('can exceed capacity before filling all positions and reclaims replaced cost', () => {
    {
      const s = freshState()
      s.wheels[0] = { ...createWheel('main', 'capacity-fixture'), slots: ['s1', null, null, null] }
      s.inventory.push('s2', 's3', 's4')
      expect(validateSave(s)).toEqual(s); expect(usedCapacity(s, s.wheels[0])).toBe(1)
      expect(replacementProblem(s, s.wheels[0], 1, 's5')).toContain('exceed')
      expect(() => transact(s, { type: 'swap', wheelId: 'main', position: 1, inventorySlotId: 's5' })).toThrow('capacity')
      const next = transact(s, { type: 'swap', wheelId: 'main', position: 0, inventorySlotId: 's5' })
      expect(next.wheels[0].slots).toEqual(['s5', null, null, null])
    }
  })
  it('lets a support target a future rotation resource, not only pies', () => {
    {
      const s = freshState(); s.slots[1].definitionId = 'rotation-fixture'; s.slots[1].baseValue = '10'
      const done = settleSpin(acceptSpin(s, 0, payingRandom()), 3000)
      const compression = decimal('2.828').log(10).plus(1)
      const expected = decimal(15).times(compression).plus(decimal('3.36').times(compression)).plus(decimal(3567).div(360))
      expect(done.pies).toBe('0'); expect(done.rotations).toBe(amount(expected))
      expect(validateSave(done)).toEqual(done)
    }
  })
  it('defaults unknown modifier level scaling to no change in an isolated fixture', () => {
    {
      const s = freshState()
      expect(slotCalculation({ id: 'fixture', definitionId: 'modifier-fixture', baseValue: '7', quality: 1, purity: 1, level: 1 }, 1, s.upgrades).value).toBe('7')
      expect(slotCalculation({ id: 'fixture', definitionId: 'modifier-fixture', baseValue: '7', quality: 1, purity: 1, level: 100 }, 100, s.upgrades).value).toBe('7')
    }
  })
})

it('keeps controlled unknown-ownership errors when using scoped slot indexes',()=>{
 const state=freshState(),wheel=state.wheels[0],slots=new Map(state.slots.map(slot=>[slot.id,slot]))
 state.inventory.push('missing')
 expect(()=>replacementProblem(state,wheel,0,'missing')).toThrow(RuleRejection)
 const malformed={...wheel,slots:['missing',null,null,null]}
 expect(()=>usedCapacity(state,malformed,slots)).toThrow(RuleRejection)
 expect(()=>replacementProblem(state,malformed,0,'s5')).toThrow(RuleRejection)
 expect(()=>wheelCapacity({...wheel,definitionId:'missing',wheelcha:{color:'brown',baseCapacity:4,baseCriticalChance:0}},state)).toThrow(ConfigurationError)
})
