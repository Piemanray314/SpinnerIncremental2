import Decimal from 'decimal.js'
import { NumericRangeError } from './errors'

// Decimal.js supplies arithmetic; canonical strings are the in-memory Amount type.
// Persistence encodes every Amount as a normalized decimal mantissa/exponent pair.
// 40 significant digits; a bounded exponent is an engineering guard, not a cap mechanic.
// Wider internal bounds let amount() reject overflow/underflow instead of silently clamping an intermediate.
export const D = Decimal.clone({ precision: 40, maxE: 9000000000000000, minE: -9000000000000000 })
export type Amount = string
export const decimal = (value: Amount | number) => new D(value)
export function amount(value: Decimal.Value): Amount {
  const n = new D(value).toSignificantDigits(40)
  if (!n.isFinite() || n.isNegative() || Math.abs(n.e) > 1000000000000000) {
    throw new NumericRangeError()
  }
  return n.toString()
}
export function isAmount(value: unknown): value is Amount {
  if (typeof value !== 'string' || value.length > 128 || !/^(0|[1-9]\d*)(\.\d+)?(e[+-]?\d+)?$/.test(value)) return false
  try { return amount(value) === value } catch { return false }
}
export const plus = (a: Amount, b: Amount) => amount(decimal(a).plus(b))
export const minus = (a: Amount, b: Amount) => amount(decimal(a).minus(b))
export const times = (a: Amount, b: Amount) => amount(decimal(a).times(b))
