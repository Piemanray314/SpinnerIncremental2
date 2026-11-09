import { decimal } from '../game/numbers'
import type { Currency } from '../game/types'
import { presentNumber } from './numbers'
import type { FormatOptions, Numeric } from './numbers'

interface CurrencyDisplay { readonly id: Currency; readonly singular: string; readonly plural: string; readonly order: number }
export const CURRENCY_DISPLAY: Readonly<Record<Currency, CurrencyDisplay>> = Object.freeze({
  muffins:Object.freeze({id:'muffins',singular:'muffin',plural:'muffins',order:3}),
  pies: Object.freeze({ id: 'pies', singular: 'pie', plural: 'pies', order: 0 }),
  scraps: Object.freeze({ id: 'scraps', singular: 'scrap', plural: 'scraps', order: 2 }),
  rotations: Object.freeze({ id: 'rotations', singular: 'rotation', plural: 'rotations', order: 1 }),
})
export const orderedCurrencies = () => Object.values(CURRENCY_DISPLAY).sort((a, b) => a.order - b.order).map(c => c.id)
export interface CurrencyFormatOptions extends FormatOptions { readonly nameCase?: 'lower' | 'title' }
export function currencyName(currency: Currency, value?: Numeric, nameCase: CurrencyFormatOptions['nameCase'] = 'lower'): string {
  const metadata = CURRENCY_DISPLAY[currency]
  const name = value !== undefined && decimal(value).eq(1) ? metadata.singular : metadata.plural
  return nameCase === 'title' ? name[0].toUpperCase() + name.slice(1) : name
}
export function presentCurrency(value: Numeric, currency: Currency, options: CurrencyFormatOptions = {}) {
  if (decimal(value).isNegative()) throw new RangeError('Currency presentation requires a nonnegative amount.')
  const number = presentNumber(value, options)
  const exactLabel = currencyName(currency, value, options.nameCase)
  // Explicit whole-result views label their rounded quantity; prices/balances
  // retain original-value pluralization and their near-one safety behavior.
  const label = options.allowRoundedOne && options.display !== 'exact' ? currencyName(currency, decimal(value).toDecimalPlaces(options.decimalPlaces ?? 0).toString(), options.nameCase) : exactLabel
  return { ...number, number: number.text, label, text: number.text + ' ' + label, exact: number.exact + ' ' + exactLabel }
}
export const formatCurrency = (value: Numeric, currency: Currency, options: CurrencyFormatOptions = {}) => presentCurrency(value, currency, options).text
