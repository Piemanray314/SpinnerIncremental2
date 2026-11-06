import { requireConfiguration } from './errors'
import { decimal, isAmount } from './numbers'
import { CURRENCIES } from './types'
import type { Costs, Price } from './types'

export function validatePrice(price: unknown, context = 'Price'): asserts price is Price {
  requireConfiguration(typeof price === 'object' && price !== null && !Array.isArray(price), 'PRICE_MISSING', context + ': missing price.')
  requireConfiguration(Object.getPrototypeOf(price) === Object.prototype || Object.getPrototypeOf(price) === null, 'PRICE_INVALID', context + ': expected a plain price object.')
  const entries = Object.entries(price)
  if (Object.hasOwn(price, 'free')) {
    requireConfiguration(entries.length === 1 && entries[0][0] === 'free' && entries[0][1] === true, 'PRICE_FREE', context + ': free prices must be exactly { free: true }.')
    return
  }
  requireConfiguration(entries.length > 0 && entries.every(([currency, value]) => CURRENCIES.some(c => c === currency) && isAmount(value)), 'PRICE_INVALID', context + ': expected canonical nonnegative currency amounts.')
  requireConfiguration(entries.some(([, value]) => decimal(value as string).gt(0)), 'PRICE_FREE', context + ': zero prices require an explicit free declaration.')
}
export function priceCosts(price: Price): Costs {
  validatePrice(price)
  return Object.hasOwn(price, 'free') ? {} : { ...price }
}
