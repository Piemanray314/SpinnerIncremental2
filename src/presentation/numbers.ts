import type Decimal from 'decimal.js'
import { D, decimal } from '../game/numbers'

export type Numeric = string | number
export interface NumberNotation {
  readonly id: string
  // The value is already rounded for presentation. Never mutate global Decimal
  // configuration. Future notations are supplied explicitly, not selected here.
  format(value: Decimal, significantDigits: number): string
}
export const DEFAULT_NOTATION: NumberNotation = Object.freeze({
  id: 'standard', format: (value: Decimal, digits: number) => value.toExponential(digits - 1),
})
export interface FormatOptions {
  readonly display?: 'compact' | 'detailed' | 'exact'
  readonly significantDigits?: number
  readonly decimalPlaces?: number
  readonly grouping?: boolean
  readonly notation?: NumberNotation
  readonly rounding?: 'decimal-places' | 'significant'
  readonly allowRoundedOne?: boolean
}
export const EFFECT_FORMAT: FormatOptions = Object.freeze({ decimalPlaces: 3, grouping: false })
export interface NumberPresentation { text: string; exact: string; rounded: boolean }
const grouped = (value: string, grouping: boolean) => {
  const [whole, fraction] = value.split('.')
  return (grouping ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : whole) + (fraction === undefined ? '' : '.' + fraction)
}
const scaled = (value: Decimal) => value.e >= 6 || value.e < -6
const exactText = (value: Decimal, grouping: boolean) => scaled(value) ? value.toExponential() : grouped(value.toFixed(), grouping)
export const presentNumber=(value:Numeric,options:FormatOptions={}):NumberPresentation=>presentDecimal(decimal(value),options)
// Internal presentation path; Decimal operations below are non-mutating.
export function presentDecimal(n:Decimal, options: FormatOptions = {}): NumberPresentation {
  if (!n.isFinite()) throw new RangeError('A finite numeric value is required for presentation.')
  const display = options.display ?? 'compact', grouping = options.grouping ?? true
  const digits = options.significantDigits ?? (display === 'detailed' ? 12 : 3)
  const places = options.decimalPlaces ?? (display === 'detailed' ? 6 : 0)
  if (!Number.isInteger(digits) || digits < 1 || digits > 40 || !Number.isInteger(places) || places < 0 || places > 40) throw new RangeError('Presentation precision must be within the supported 40 digits.')
  let cachedExact:string|undefined
  const exact = () => cachedExact ??= exactText(n, grouping)
  if (display === 'exact') return { text: exact(), exact: exact(), rounded: false }
  let shown = options.rounding === 'significant' || scaled(n) ? n.toSignificantDigits(digits, D.ROUND_HALF_UP) : n.toDecimalPlaces(places, D.ROUND_HALF_UP)
  // Preserve nonzero magnitudes and distinguish fractional values from exact ±1.
  if (options.rounding !== 'significant' && (!n.isZero() && shown.isZero() || !options.allowRoundedOne && !n.abs().eq(1) && shown.abs().eq(1))) {
    shown = n.toSignificantDigits(digits, D.ROUND_HALF_UP)
    if (!n.abs().eq(1) && shown.abs().eq(1)) shown = n
  }
  const text = scaled(shown) ? (options.notation ?? DEFAULT_NOTATION).format(new D(shown), digits) : grouped(shown.toFixed(), grouping)
  return { text: options.rounding === 'significant' && !n.abs().eq(1) && shown.abs().eq(1) ? '≈' + text : text, get exact(){return exact()}, rounded: !shown.eq(n) }
}
export const formatNumber = (value: Numeric, options: FormatOptions = {}) => presentNumber(value, options).text
export const formatMultiplier = (value: Numeric, options: FormatOptions = {}) => '×' + formatNumber(value, { ...EFFECT_FORMAT, ...options })
// Input is percentage points, not a ratio: 1 means 1%.
export const formatPercentage = (value: Numeric, options: FormatOptions = {}) => formatNumber(value, { ...EFFECT_FORMAT, ...options }) + '%'
export function formatDuration(milliseconds: Numeric, options: FormatOptions & { readonly style?: 'long' | 'short' } = {}): string {
  const seconds = decimal(milliseconds).div(1000)
  if (!seconds.isFinite() || seconds.isNegative()) throw new RangeError('A finite nonnegative duration is required.')
  const text = presentDecimal(seconds, { ...EFFECT_FORMAT, ...options }).text
  return options.style === 'short' ? text + 's' : text + (seconds.eq(1) ? ' second' : ' seconds')
}

export const breakdownOptions = (value: Numeric): FormatOptions => ({ rounding: 'significant', significantDigits: decimal(value).abs().lt('1e6') ? 6 : 3, grouping: false })
export const rewardOptions = (value: Numeric): FormatOptions => decimal(value).abs().gte(1) ? { decimalPlaces: 0, allowRoundedOne: true } : breakdownOptions(value)
export const wheelLabelOptions = (value: Numeric): FormatOptions => {const n=decimal(value).abs();return n.gt(99)?{decimalPlaces:0,grouping:false}:n.gt(9)?{decimalPlaces:1,grouping:false}:{rounding:'significant',significantDigits:3,grouping:false}}
