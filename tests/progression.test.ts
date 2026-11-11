import { UPGRADE } from '../src/content/upgradeIds'
import { describe, expect, it } from 'vitest'
import { acceptSpin, freshState, settleSpin, transact } from '../src/game/engine'
import { buildUnlocked, supportCapacity } from '../src/game/progression'
import { createSlot, createWheel } from '../src/game/entities'
import { canPrestigeSlot, globalCost, prestigeCost, slotLevelQuote, slotPrestige, slotPrestigeQuote } from '../src/game/costs'
import { amount, decimal } from '../src/game/numbers'
import { validateSave } from '../src/persistence/schema'
import { decodeSave, encodeSave } from '../src/persistence/codec'

const funded = (pies = '1000', rotations = '0') => {
  const s = freshState()
  s.guide.step=10
  s.pies = s.lifetimePies = amount(pies); s.rotations = s.lifetimeRotations = amount(rotations)
  return s
}
describe('support unlock progression', () => {
  it('starts with only the main wheel, no support positions, and a locked build', () => {
    const s = freshState()
    expect(s.wheels).toHaveLength(1); expect(s.slots).toHaveLength(5)
    expect(s.inventory).toEqual(['s5']); expect(s.loadout.supportWheelIds).toEqual([])
    expect(supportCapacity(s.upgrades)).toBe(0); expect(buildUnlocked(s)).toBe(false)
    expect(() => transact(s, { type: 'swap', wheelId: 'main', position: 0, inventorySlotId: 's5' })).toThrow('Unlock Build')
    const done = settleSpin(acceptSpin(s, 0, () => 0.3), 3000)
    expect(done.pies).toBe('3'); expect(done.rotations).toBe('3.825')
    expect(validateSave(done)).toEqual(done)
  })
  it('grants an empty unequipped addition wheel and an inventory slot exactly once for 100 pies', () => {
    const s = funded('100'), next = transact(s, { type: 'buy-global', upgradeId: UPGRADE.anotherOne, mode: 100 })
    expect(next.pies).toBe('0'); expect(next.lifetimePies).toBe('100')
    expect(buildUnlocked(next)).toBe(true); expect(supportCapacity(next.upgrades)).toBe(1)
    expect(next.wheels).toHaveLength(2); expect(next.slots).toHaveLength(6)
    expect(next.wheels[1].slots).toEqual([null,null,null,null,null]); expect(next.inventory).toEqual(['s5','s6'])
    expect(next.loadout.supportWheelIds).toEqual([])
    expect(() => transact(next, { type: 'buy-global', upgradeId: UPGRADE.anotherOne, mode: 1 })).toThrow('Maximum')
    const equipped = transact(next, { type: 'add-wheel', wheelId: next.wheels[1].id })
    expect(equipped.loadout.supportWheelIds).toEqual([next.wheels[1].id])
    expect(validateSave(equipped)).toEqual(equipped)
  })
  it('requires the first unlock, then grants multiplication and a second position for 150 pies', () => {
    const s = funded('250'), before = JSON.stringify(s)
    expect(() => transact(s, { type: 'buy-global', upgradeId: UPGRADE.multipliers, mode: 1 })).toThrow('previous')
    expect(JSON.stringify(s)).toBe(before)
    let next = transact(s, { type: 'buy-global', upgradeId: UPGRADE.anotherOne, mode: 1 })
    next = transact(next, { type: 'buy-global', upgradeId: UPGRADE.multipliers, mode: 1 })
    expect(next.pies).toBe('0'); expect(next.wheels).toHaveLength(3); expect(supportCapacity(next.upgrades)).toBe(2)
    expect(next.loadout.supportWheelIds).toEqual([])
    expect(next.slots[6].definitionId).toBe('times2')
    expect(decodeSave(encodeSave(next))).toEqual(next)
  })
  it('allocates grant slot IDs after retained older inventory without collisions', () => {
    let s = funded('250')
    s.slots.push(createSlot('s6', 'pie1')); s.inventory.push('s6'); s.nextSlot = 7
    expect(s.inventory).toContain('s6')
    s = transact(s, { type: 'buy-global', upgradeId: UPGRADE.anotherOne, mode: 1 })
    expect(s.wheels[1].slots).toEqual([null,null,null,null,null]);expect(s.inventory).toContain('s7')
    s = transact(s, { type: 'buy-global', upgradeId: UPGRADE.multipliers, mode: 1 })
    expect(s.wheels[2].slots).toEqual([null,null,null,null,null,null]);expect(s.inventory).toContain('s8')
    expect(s.nextSlot).toBe(9); expect(validateSave(s)).toEqual(s)
  })
  it('does not charge or grant anything on insufficient funds or owned-item limits', () => {
    const s = funded('24'), before = JSON.stringify(s)
    expect(() => transact(s, { type: 'buy-global', upgradeId: UPGRADE.anotherOne, mode: 1 })).toThrow('afford')
    expect(JSON.stringify(s)).toBe(before)
    const full = funded('100')
    for (let i = 1; i < 64; i++) full.wheels.push(createWheel('fixture-' + i, 'pie-frame'))
    const original = structuredClone(full)
    expect(() => transact(full, { type: 'buy-global', upgradeId: UPGRADE.anotherOne, mode: 1 })).toThrow('limit')
    expect(full).toEqual(original)
  })
  it('enforces support capacity at equip and validation while allowing reversible removal', () => {
    let s = transact(funded(), { type: 'buy-global', upgradeId: UPGRADE.anotherOne, mode: 1 })
    s = transact(s, { type: 'add-wheel', wheelId: 'add' })
    s.wheels.push(createWheel('extra-fixture', 'add-frame'))
    expect(() => transact(s, { type: 'add-wheel', wheelId: 'extra-fixture' })).toThrow('No available')
    const invalid = structuredClone(s); invalid.loadout.supportWheelIds.push('extra-fixture')
    expect(() => validateSave(invalid)).toThrow('support count')
    s = transact(s, { type: 'remove-wheel', wheelId: 'add' })
    expect(transact(s, { type: 'add-wheel', wheelId: 'extra-fixture' }).loadout.supportWheelIds).toEqual(['extra-fixture'])
  })
  it('sells four additional support positions at the supplied prices, without granting wheels', () => {
    const prices = ['1000000000', '1e+40', '1e+1000', '1e+150000']
    expect(prices.map((_, i) => globalCost(UPGRADE.additionalWheelSlot, i).pies)).toEqual(prices)
    let s = funded('1e+150001')
    expect(() => transact(s, { type: 'buy-global', upgradeId: UPGRADE.additionalWheelSlot, mode: 'max' })).toThrow('previous')
    s = transact(s, { type: 'buy-global', upgradeId: UPGRADE.anotherOne, mode: 1 })
    s = transact(s, { type: 'buy-global', upgradeId: UPGRADE.multipliers, mode: 1 })
    const count = s.wheels.length
    s = transact(s, { type: 'buy-global', upgradeId: UPGRADE.additionalWheelSlot, mode: 'max' })
    expect(s.upgrades[UPGRADE.additionalWheelSlot]).toBe(4); expect(supportCapacity(s.upgrades)).toBe(6)
    expect(s.wheels).toHaveLength(count)
    expect(() => transact(s, { type: 'buy-global', upgradeId: UPGRADE.additionalWheelSlot, mode: 1 })).toThrow('Maximum')
    expect(validateSave(s)).toEqual(s)
  })
  it('allows unlock purchases during an accepted spin', () => {
    const s = acceptSpin(funded(), 0, () => 0.3), before = structuredClone(s)
    expect(transact(s, { type: 'buy-global', upgradeId: UPGRADE.anotherOne, mode: 1 }).pending).toEqual(s.pending)
    expect(s).toEqual(before)
  })
  it('fits both grants into the final positions of a large existing inventory', () => {
    let s = funded('2000')
    for (let i = 6; i <= 254; i++) { const slot = createSlot('s' + i, 'pie1'); s.slots.push(slot); s.inventory.push(slot.id) }
    s.nextSlot = 255
    s = transact(s, { type: 'buy-global', upgradeId: UPGRADE.anotherOne, mode: 1 })
    expect(s.slots).toHaveLength(255)
    s = transact(s, { type: 'buy-global', upgradeId: UPGRADE.multipliers, mode: 1 })
    expect(s.slots).toHaveLength(256); expect(validateSave(s)).toEqual(s)
  })
})
describe('slot-only prestige boundaries', () => {
  it('makes Buy Max stop at 100 even with enough pies for all tier-3 levels', () => {
    const s = funded('1e+100', '1e+12'); s.slots[0].tier = 3
    const quote = slotLevelQuote(s, s.slots[0], 'max')
    expect(quote.to).toBe(100); expect(quote.count).toBe(99)
    const next = transact(s, { type: 'upgrade-slot', slotId: 's1', mode: 'max' })
    expect(next.slots[0].level).toBe(100); expect(next.rotations).toBe(s.rotations)
    expect(slotLevelQuote(next, next.slots[0], 'max').count).toBe(0)
    expect(() => transact(next, { type: 'upgrade-slot', slotId: 's1' })).toThrow('Prestige')
    expect(validateSave(next)).toEqual(next)
  })
  it('charges rotations and advances 100→101 / 200→201 while preserving cumulative levels', () => {
    let s = funded('1e+100', '1e+12'); s.slots[0].tier = 3; s.slots[0].level = 100
    expect(slotPrestige(s.slots[0])).toBe(0); expect(prestigeCost(s.slots[0])).toEqual({ rotations: '10000' })
    s = transact(s, { type: 'prestige-slot', slotId: 's1' })
    expect(s.slots[0].level).toBe(101); expect(slotPrestige(s.slots[0])).toBe(1)
    expect(s.rotations).toBe('999999990000'); expect(s.pies).toBe('1e+100')
    s = transact(s, { type: 'upgrade-slot', slotId: 's1', mode: 'max' })
    expect(s.slots[0].level).toBe(200); expect(prestigeCost(s.slots[0])).toEqual({ rotations: '100000000' })
    s = transact(s, { type: 'prestige-slot', slotId: 's1' })
    expect(s.slots[0].level).toBe(201); expect(slotPrestige(s.slots[0])).toBe(2)
    s = transact(s, { type: 'upgrade-slot', slotId: 's1', mode: 'max' })
    expect(s.slots[0].level).toBe(300); expect(canPrestigeSlot(s.slots[0])).toBe(false)
    expect(decodeSave(encodeSave(s))).toEqual(s)
  })
  it('never offers prestige for Tier 1 or away from a boundary', () => {
    const s = funded('1000', '1e+20')
    s.slots[0].level = 100
    expect(slotPrestigeQuote(s, s.slots[0]).capped).toBe(true)
    expect(() => transact(s, { type: 'prestige-slot', slotId: 's1' })).toThrow('Maximum')
    s.slots[0].tier = 2; s.slots[0].level = 99
    expect(canPrestigeSlot(s.slots[0])).toBe(false)
    expect(() => transact(s, { type: 'prestige-slot', slotId: 's1' })).toThrow('Maximum')
  })
  it('rejects an unaffordable prestige atomically and keeps lifetime totals on success', () => {
    const s = funded('500', '9999'); s.slots[0].tier = 2; s.slots[0].level = 100
    const before = structuredClone(s)
    expect(() => transact(s, { type: 'prestige-slot', slotId: 's1' })).toThrow('afford')
    expect(s).toEqual(before)
    s.rotations = s.lifetimeRotations = '10000'
    const next = transact(s, { type: 'prestige-slot', slotId: 's1' })
    expect(next.rotations).toBe('0'); expect(next.lifetimeRotations).toBe('10000'); expect(next.lifetimePies).toBe('500')
  })
  it('keeps wheel levels uncapped and uses their original formula beyond 100', () => {
    const s = funded('0', '1e+10000')
    const first = transact(s, { type: 'upgrade-wheel', wheelId: 'main', mode: 'max' })
    expect(first.wheels[0].level).toBe(100)
    const next = transact(first, { type: 'upgrade-wheel', wheelId: 'main', mode: 'max' })
    expect(next.wheels[0].level).toBeGreaterThan(100)
    expect(decimal(next.rotations).gte(0)).toBe(true)
    expect(amount(next.lifetimeRotations)).toBe(s.lifetimeRotations)
    expect(validateSave(next)).toEqual(next)
  })
})
