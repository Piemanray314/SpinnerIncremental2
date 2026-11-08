import { UPGRADE } from '../src/content/upgradeIds'
import { describe, expect, it, vi } from 'vitest'
import { CATALOG, validateCatalog } from '../src/content/validation'
import { UPGRADES } from '../src/content/upgrades'
import { assertUpgradeHandler, consecutiveCosts, quotePurchase, upgradeCost } from '../src/game/costs'
import * as costs from '../src/game/costs'
import { acceptSpin, freshState, transact } from '../src/game/engine'
import { calculate, operation } from '../src/game/trace'
import { ConfigurationError, NumericRangeError } from '../src/game/errors'
import { validatePrice } from '../src/game/prices'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PurchaseButton } from '../src/ui/Purchase'
import type { Action, EffectKind, UpgradeId } from '../src/game/types'
import type { UpgradeDefinition } from '../src/content/upgrades'

type Mutable<T> = T extends object ? { -readonly [K in keyof T]: Mutable<T[K]> } : T
const fixture = () => structuredClone(CATALOG) as Mutable<typeof CATALOG>
const wallet = { pies: '1000', rotations: '1000' }
const tasty = UPGRADES.find(u => u.id === UPGRADE.tastyPies)!

describe('catalog verification', () => {
  it('validates the real catalog and its complete current prices', () => expect(() => validateCatalog()).not.toThrow())
  it('rejects duplicate IDs and mismatched definition keys', () => {
    const c = fixture(); c.upgrades.push(c.upgrades[0])
    expect(() => validateCatalog(c)).toThrow(/duplicate/)
    const d = fixture(); d.slots.pie3.id = 'pie1'
    expect(() => validateCatalog(d)).toThrow(/duplicate/)
    const e = fixture(); e.wheels['pie-frame'].id = 'other'
    expect(() => validateCatalog(e)).toThrow(/key/)
  })
  it('rejects missing registrations, prerequisites, and prerequisite cycles', () => {
    const c = fixture(); c.upgrades.pop()
    expect(() => validateCatalog(c)).toThrow(/registration/)
    const d = fixture(); d.upgrades[0].requires = 'missing' as UpgradeId
    expect(() => validateCatalog(d)).toThrow(/prerequisite/)
    const e = fixture(); e.upgrades.find(u=>u.id===UPGRADE.anotherOne)!.requires = UPGRADE.multipliers
    expect(() => validateCatalog(e)).toThrow(/cyclic/)
  })
  it('checks starter, shop, and grant references and placement budgets', () => {
    const c = fixture(); c.starter.slots[0][1] = 'missing'
    expect(() => validateCatalog(c)).toThrow(/Starting slot/)
    const d = fixture(); d.grants.addition.slotDefinitionId = 'missing'
    expect(() => validateCatalog(d)).toThrow(/grant/)
    const e = fixture(); e.starter.inventory.push('s1')
    expect(() => validateCatalog(e)).toThrow(/duplicate/)
    const f = fixture(); f.wheels['pie-frame'].maxCapacity = 1
    expect(() => validateCatalog(f)).toThrow(/capacity/)
  })
  it('rejects unsupported formula, effect, level, and upgrade handlers', () => {
    const c = fixture(); c.upgrades[0].cost = { kind: 'formula', formula: 'unknown' as 'faster' }
    expect(() => validateCatalog(c)).toThrow(/Price formula/)
    const d = fixture(); d.slots.pie1.effect.type = 'unknown' as EffectKind
    expect(() => validateCatalog(d)).toThrow(/Slot type/)
    const e = fixture(); e.slots.pie1.levelRule = 'unknown' as 'none'
    expect(() => validateCatalog(e)).toThrow(/level rule/)
    expect(() => assertUpgradeHandler('unknown' as UpgradeId)).toThrow(ConfigurationError)
  })
  it('keeps undefined modifiers out of playable content', () => {
    const c = fixture(); c.slots.pie1.effect = { type: 'modifier', value: '1' }
    expect(() => validateCatalog(c)).toThrow(/Modifier reward behavior/)
  })
  it.each(['-1', 'NaN', 'Infinity', '01', '1.0', '', '1e1000'])('rejects noncanonical catalog amount %s', value => {
    const c = fixture(); c.slots.pie1.effect.value = value
    expect(() => validateCatalog(c)).toThrow(/invalid value/)
  })
})

describe('explicit prices and quote failures', () => {
  it('reproduces the missing fourth price without granting a free level', () => {
    const incomplete = { ...tasty, maxLevel: 4 }
    const quote = quotePurchase(wallet, 3, 4, 1, level => upgradeCost(incomplete, level))
    expect(quote).toMatchObject({ count: 0, to: 3, unavailable: 'configuration', problem: { checkId: 'PRICE_COVERAGE' } })
    expect(() => upgradeCost(incomplete, 3)).toThrow(ConfigurationError)
  })
  it('rejects sparse lists and missing price configuration', () => {
    const sparse = { ...tasty, cost: { kind: 'list' as const, prices: Array(3) } }
    expect(() => upgradeCost(sparse, 0)).toThrow(ConfigurationError)
    expect(() => upgradeCost({ ...tasty, cost: undefined } as unknown as UpgradeDefinition, 0)).toThrow(ConfigurationError)
  })
  it('rejects unsupported cost kinds and a landing-only empty effect in slot definitions', () => {
    expect(quotePurchase(wallet, 0, 1, 1, level => upgradeCost({ ...tasty, cost: { kind: 'unknown' } } as unknown as UpgradeDefinition, level)).unavailable).toBe('configuration')
    const c = fixture(); c.slots.pie1.effect.type = 'none' as EffectKind
    expect(() => validateCatalog(c)).toThrow(ConfigurationError)
    expect(() => validatePrice(Object.assign(Object.create({ free: true }), { pies: '5' }))).toThrow(ConfigurationError)
  })
  it.each([undefined, {}, { pies: '0' }, { pies: '-5' }, { pies: '1.0' }, { pies: 'NaN' }, { shards: '5' }, { free: false }, { free: true, pies: '5' }])('rejects invalid or implicitly free price %j', price => {
    expect(() => validatePrice(price)).toThrow(ConfigurationError)
  })
  it('allows an explicitly free fixture purchase and labels its quote', () => {
    const free = { ...tasty, cost: { kind: 'list' as const, prices: [{ free: true as const }, { free: true as const }, { free: true as const }] } }
    const quote = quotePurchase({ pies: '0', rotations: '0' }, 0, 3, 'max', level => upgradeCost(free, level))
    expect(quote).toMatchObject({ count: 3, to: 3, costs: {}, free: true })
    expect(renderToStaticMarkup(createElement(PurchaseButton, { quote, disabled: false, onBuy() {} }))).toContain('Free')
    const s = freshState(); s.guide.step=10; const mock = vi.spyOn(costs, 'globalCost').mockReturnValue({ free: true })
    try {
      const next = transact(s, { type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 1 })
      expect(next.upgrades[UPGRADE.tastyPies]).toBe(1); expect(next.pies).toBe('0')
    } finally { mock.mockRestore() }
  })
  it('does not reduce a bulk configuration failure to a smaller affordable purchase', () => {
    const quote = quotePurchase(wallet, 0, 3, 'max', level => level === 2 ? {} : { pies: '1' })
    expect(quote.count).toBe(0); expect(quote.unavailable).toBe('configuration')
  })
  it('leaves engine state unchanged when a quoted price is missing', () => {
    const s = freshState();s.guide.step=10; const before = structuredClone(s)
    const mock = vi.spyOn(costs, 'globalCost').mockReturnValue({})
    try { expect(() => transact(s, { type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 1 })).toThrow(ConfigurationError) }
    finally { mock.mockRestore() }
    expect(s).toEqual(before)
  })
  it('distinguishes numeric limits from configuration and unexpected failures', () => {
    expect(quotePurchase(wallet, 0, 1, 1, () => { throw new NumericRangeError() }).unavailable).toBe('numeric')
    const unaffordable = quotePurchase({ pies: '0', rotations: '0' }, 0, 1, 1, () => ({ pies: '5' }))
    expect(unaffordable.count).toBe(0); expect(unaffordable.unavailable).toBeUndefined()
    expect(() => quotePurchase(wallet, 0, 1, 1, () => { throw new Error('Unexpected bug') })).toThrow('Unexpected bug')
  })
  it('does not skip irregular early prices unless monotonicity is explicitly promised', () => {
    const total = consecutiveCosts(0, 10001, level => ({ pies: level === 0 ? '1e+60' : level === 10000 ? '1e+50' : '1' }))
    expect(total.pies).toBe('1.0000000001e+60')
  })
  it('rejects unknown actions, formulas, reward effects, and trace operations', () => {
    expect(() => transact(freshState(), { type: 'unknown' } as unknown as Action)).toThrow(ConfigurationError)
    const pending = acceptSpin(freshState(), 0, () => 0.3).pending!
    const landing = { ...pending.landings[0], operation: 'unknown' as EffectKind }
    expect(() => calculate([landing])).toThrow(ConfigurationError)
    expect(() => calculate([{ ...landing, operation: 'modifier' }])).toThrow(/Modifier reward behavior/)
    expect(() => upgradeCost({ ...tasty, cost: { kind: 'formula', formula: 'unknown' } } as unknown as UpgradeDefinition, 0)).toThrow(ConfigurationError)
    expect(() => operation('unknown' as 'add', [pending.pies, pending.pies], 'Invalid', 'fixture')).toThrow(ConfigurationError)
  })
})
