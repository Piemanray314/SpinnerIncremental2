import { ConfigurationError } from '../game/errors'
import { validatePrice } from '../game/prices'
import type { Currency, PurchaseQuote } from '../game/types'
import { CURRENCY_DISPLAY, presentCurrency } from './currencies'
import type { CurrencyFormatOptions } from './currencies'

export interface CostPresentation { text: string; exact: string; rounded: boolean; status: 'paid' | 'free' | 'unavailable' | 'numeric-limit' | 'maxed' }
const status = (text: string, kind: CostPresentation['status']): CostPresentation => ({ text, exact: text, rounded: false, status: kind })
export function presentCosts(price: unknown, options: CurrencyFormatOptions = {}): CostPresentation {
  try { validatePrice(price) }
  catch (error) { if (error instanceof ConfigurationError) return status('Unavailable', 'unavailable'); throw error }
  if (price.free) return status('Free', 'free')
  const currencies = (Object.keys(price) as Currency[]).sort((a, b) => CURRENCY_DISPLAY[a].order - CURRENCY_DISPLAY[b].order)
  const parts = currencies.map(currency => presentCurrency(price[currency]!, currency, options))
  return { text: parts.map(p => p.text).join(' & '), exact: parts.map(p => p.exact).join(' & '), rounded: parts.some(p => p.rounded), status: 'paid' }
}
export const formatCosts = (price: unknown, options: CurrencyFormatOptions = {}) => presentCosts(price, options).text
export function presentPurchaseCost(quote: PurchaseQuote, options: CurrencyFormatOptions = {}): CostPresentation {
  if (quote.capped) return status('Max Level', 'maxed')
  if (quote.unavailable === 'configuration') return status('Unavailable', 'unavailable')
  if (quote.unavailable === 'numeric') return status('Numeric Limit', 'numeric-limit')
  if (quote.free) return quote.count > 0 && Object.keys(quote.costs).length === 0 ? presentCosts({ free: true }, options) : status('Unavailable', 'unavailable')
  return presentCosts(quote.costs, options)
}
