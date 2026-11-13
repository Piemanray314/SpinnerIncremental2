import {muffinIds,muffinPrice} from './muffins'
import { UPGRADE } from '../content/upgradeIds'
import { UPGRADE_BY_ID } from '../content/upgrades'
import type { UpgradeDefinition } from '../content/upgrades'
import { assertNever, ConfigurationError, NumericRangeError, requireConfiguration } from './errors'
import { priceCosts, validatePrice } from './prices'
import { amount, decimal, plus } from './numbers'
import type { Currency } from './types'
import { CURRENCIES } from './types'
import type { BuyMode, Costs, Price, PurchaseQuote, UpgradeId } from './types'
import type { SlotInstance, WheelInstance } from './types'
import { individualPrices } from './individualPrices'
import { quoteSlotLevels } from './individualQuotes'
import { maxSlotLevel } from './entities'
import { TUNING } from '../content/tuning'
const FACTORIALS = [1]
for (let n = 1; n <= 19; n++) FACTORIALS.push(FACTORIALS[n - 1] * n)

export const slotPrestige = (slot: SlotInstance) => Math.floor((slot.level - 1) / TUNING.levelsPerTier)
export const canPrestigeSlot = (slot: SlotInstance) => slot.level % TUNING.levelsPerTier === 0 && slot.level < maxSlotLevel(slot)
export const prestigeCost = (slot: SlotInstance): Costs => ({ rotations: amount(decimal(10000).pow(slotPrestige(slot) + 1)) })
export function slotLevelQuote(state: Partial<Record<Currency, string>>, slot: SlotInstance, mode: BuyMode) {
  const blockLimit = Math.ceil(slot.level / TUNING.levelsPerTier) * TUNING.levelsPerTier
  return quoteSlotLevels(state,slot,Math.min(maxSlotLevel(slot),blockLimit),mode)
}
export function slotPrestigeQuote(state: Partial<Record<Currency, string>>, slot: SlotInstance): PurchaseQuote {
  if (!canPrestigeSlot(slot)) return { count: 0, costs: {}, from: slot.level, to: slot.level, capped: true }
  const costs = prestigeCost(slot), count = canAfford(state, costs) ? 1 : 0
  return { count, costs, from: slot.level, to: slot.level + count, capped: false }
}

export function slotCost(x: number, slot?: SlotInstance): Price {
  const pies = individualPrices.slot(x,slot)
  return { pies }
}
export const wheelCost = (x: number, wheel?: WheelInstance): Costs => ({ rotations: individualPrices.wheel(x,wheel) })
export function assertUpgradeHandler(id: UpgradeId): void {
  if(muffinIds().some(m=>m===id))return
  switch (id) {
    case UPGRADE.stackingTheWheel: case UPGRADE.winningFormula: case UPGRADE.autospinInterval: case UPGRADE.highQuality: case UPGRADE.qualityCheck: case UPGRADE.pristine: case UPGRADE.cleansing: case UPGRADE.rngManipulation: case UPGRADE.bargain: case UPGRADE.slottingForScraps:
    case UPGRADE.tastyPies: case UPGRADE.scrumptiousPies: case UPGRADE.economicBoom:
    case UPGRADE.fasterWheels: case UPGRADE.luckyWheels: case UPGRADE.powerWheels:
    case UPGRADE.anotherOne: case UPGRADE.multipliers: case UPGRADE.additionalWheelSlot:
    case UPGRADE.spinningForSlots: case UPGRADE.infiniteEnergyGlitch: case UPGRADE.comboRotations: case UPGRADE.comboGamer: case UPGRADE.strongoCombo: case UPGRADE.comboCongo: case UPGRADE.scalingCombo: return
    default: throw new ConfigurationError('UPGRADE_MISSING', 'Unknown upgrade: '+id)
  }
}
export function upgradeCost(definition: UpgradeDefinition, level: number): Price {
  assertUpgradeHandler(definition.id)
  requireConfiguration(Number.isSafeInteger(level) && level >= 0 && level < definition.maxLevel, 'PRICE_LEVEL', definition.id + ': no purchasable price at level ' + level)
  requireConfiguration(definition.cost && typeof definition.cost === 'object', 'PRICE_MISSING', definition.id + ': missing price configuration.')
  if(definition.cost.kind==='formula'&&definition.cost.formula==='muffin')return muffinPrice(definition.id,level)
  let price: Price
  switch (definition.cost.kind) {
    case 'list':
      requireConfiguration(Array.isArray(definition.cost.prices) && definition.cost.prices.length === definition.maxLevel, 'PRICE_COVERAGE', definition.id + ': price list must cover every level.')
      price = definition.cost.prices[level]
      break
    case 'formula': {
      const rule = definition.cost.formula
      let value: ReturnType<typeof decimal>, currency: Currency
      switch (rule) {
        case 'muffin':throw new ConfigurationError('PRICE_KIND','Muffin price dispatch failed.')
        case 'wheelcha-weight':value=decimal(10).times(decimal('1.15').pow(level)).floor();currency='muffins';break
        case 'rating-cap':value=decimal(2).times(decimal('1.5').pow(level*level)).floor();currency='scraps';break
        case 'rating-min':value=decimal(5).times(FACTORIALS[level]).times(decimal('1.5').pow(level*level)).floor();currency='scraps';break
        case 'rng':value=decimal(level).pow(2).div(4).times(decimal('1.1').pow(level)).floor().clamp(1,Infinity);currency='scraps';break
        case 'autospin':value=decimal('1e6').times(decimal(10).pow(level));currency='pies';break
        case 'bargain':value=decimal('1e6').times(decimal(100).pow(level));currency='pies';break
        case 'faster': value = decimal(5).pow(level); currency = 'pies'; break
        case 'lucky': value = level === 0 ? decimal(3) : decimal(10).pow(level).div(decimal(3).pow(level - 1)); currency = 'pies'; break
        case 'power': value = decimal(100).times(decimal(10).pow(level)); currency = 'rotations'; break
        case 'strongo': value=decimal('1e6').times(decimal(10).pow(level));currency='pies';break
        case 'congo': value=decimal('1e12').times(decimal('2.8').pow(level));currency='pies';break
        case 'scaling': {const x=decimal(level).plus(1);value=decimal('1e9').times(x.pow(2)).times(x.pow(x.pow(x.div(100))));currency='pies';break}
        default: return assertNever(rule, 'Price formula')
      }
      // Owner convention: formula fractions below one million are floored.
      price = { [currency]: amount(value.lt('1e6') ? value.floor() : value) }
      break
    }
    default: return assertNever(definition.cost, 'Price kind')
  }
  validatePrice(price, definition.id + ' level ' + level)
  return price
}
export function globalCost(id: UpgradeId, level: number): Price {
  const definition = UPGRADE_BY_ID.get(id)
  if (!definition) throw new ConfigurationError('UPGRADE_MISSING', 'Unknown upgrade: ' + id)
  return upgradeCost(definition, level)
}
export const addCosts = (a: Costs, b: Costs): Costs => Object.fromEntries(CURRENCIES.filter(c => a[c] !== undefined || b[c] !== undefined).map(c => [c, plus(a[c] ?? '0', b[c] ?? '0')]))
export const canAfford = (state: Partial<Record<Currency, string>>, costs: Costs) => CURRENCIES.every(c => decimal(state[c] ?? '0').gte(costs[c] ?? '0'))
export interface PricingOptions { readonly monotone?: boolean }
export function consecutiveCosts(from: number, count: number, costAt: (level: number) => Price, options: PricingOptions = {}): Costs {
  let total: Costs = {}
  // Descending summation preserves the significant terms of large wheel purchases.
  // The tail bound REQUIRES nondecreasing prices in EACH currency (missing means 0).
  // Only callers with a proven monotone curve may opt in. Irregular/discounted lists
  // use exact consecutive enumeration. No config validation may be skipped by it.
  for (let offset = count - 1; offset >= 0; offset--) {
    const cost = priceCosts(costAt(from + offset))
    if (options.monotone && count > 10000 && CURRENCIES.every(c => decimal(cost[c] ?? '0').times(offset + 1).lt(decimal(total[c] ?? '0').times('1e-45')) || (cost[c] === undefined && total[c] === undefined))) break
    total = addCosts(total, cost)
  }
  return total
}
export function quotePurchase(state: Partial<Record<Currency, string>>, from: number, maximum: number, mode: BuyMode, costAt: (level: number) => Price, options: PricingOptions = {}): PurchaseQuote {
  requireConfiguration([1, 10, 100, 'max'].includes(mode), 'PURCHASE_MODE', 'Unknown purchase quantity.')
  const limit = Math.min(maximum - from, mode === 'max' ? Number.MAX_SAFE_INTEGER : mode)
  if (limit <= 0) return { count: 0, costs: {}, from, to: from, capped: true }
  try {
    // Prices are pure within a quote. Reuse each level's calculation across
    // affordability probes without changing summation or price validation.
    const prices=new Map<number,Price>()
    const priceAt=(level:number)=>{
      const previous=prices.get(level)
      if(previous)return previous
      const price=costAt(level);prices.set(level,price);return price
    }
    const totals = new Map<number, Costs>()
    const affordable = (count: number) => {
      const cached = totals.get(count)
      if (cached) return canAfford(state, cached)
      try { const total = consecutiveCosts(from, count, priceAt, options); totals.set(count, total); return canAfford(state, total) }
      catch (error) { if (error instanceof NumericRangeError) return false; throw error }
    }
    let low = 0, high = 1
    while (high < limit && affordable(high)) { low = high; high = Math.min(limit, high * 2) }
    if (affordable(high)) low = high
    else while (low + 1 < high) {
      const mid = low + Math.floor((high - low) / 2)
      if (affordable(mid)) low = mid
      else high = mid
    }
    const costs = low ? totals.get(low)! : priceCosts(priceAt(from))
    return { count: low, costs, from, to: from + low, capped: false, free: Object.keys(costs).length === 0 }
  } catch (error) {
    if (error instanceof ConfigurationError) return { count: 0, costs: {}, from, to: from, capped: false, unavailable: 'configuration', problem: { checkId: error.checkId, detail: error.message } }
    if (error instanceof NumericRangeError) return { count: 0, costs: {}, from, to: from, capped: false, unavailable: 'numeric' }
    throw error
  }
}
