import { amount, decimal, isAmount } from '../game/numbers'
import { requireCheck } from './errors'
export type StoredAmount = [mantissa: string, exponent: number]
export function encodeAmount(value: string): StoredAmount {
  requireCheck(isAmount(value), 'NUMERIC_ENCODING', 'Invalid canonical amount.')
  const [mantissa, exponent] = decimal(value).toExponential().split('e')
  return [mantissa, Number(exponent)]
}
export function decodeAmount(raw: unknown): string {
  requireCheck(Array.isArray(raw) && raw.length === 2 && typeof raw[0] === 'string' && /^(0|[1-9])(\.\d+)?$/.test(raw[0]) && raw[0].length <= 64 && Number.isSafeInteger(raw[1]) && Math.abs(Number(raw[1])) <= 1000000000000000, 'NUMERIC_ENCODING', 'Invalid mantissa/exponent amount tuple.')
  const value = amount(raw[0] + 'e' + raw[1]), canonical = encodeAmount(value)
  requireCheck(canonical[0] === raw[0] && canonical[1] === raw[1], 'NUMERIC_ENCODING', 'Noncanonical mantissa/exponent amount.')
  return value
}
