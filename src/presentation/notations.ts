import type Decimal from 'decimal.js'
import type { NumberNotation } from './numbers'
import type { NumberFormat } from '../content/numberFormats'

// Pattern Incremental's grouping/name algorithms, adapted to Decimal inputs.
// Only the bounded integer exponent/group is native; never convert the amount.
const scientific = (value: Decimal, digits: number) => value.toExponential(digits - 1).replace('e+', 'e')
const suffixes = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qt', 'Sx', 'Sp', 'O', 'N', 'D'] as const
function letters(group: number): string {
  let text = ''
  for (let n = group; n > 0; n = Math.floor((n - 1) / 26)) text = String.fromCharCode(65 + (n - 1) % 26) + text
  return text
}
const smallNames = ['million', 'billion', 'trillion', 'quadrillion', 'quintillion', 'sextillion', 'septillion', 'octillion', 'nonillion', 'decillion', 'undecillion', 'duodecillion', 'tredecillion', 'quattuordecillion', 'quindecillion', 'sexdecillion', 'septendecillion', 'octodecillion', 'novemdecillion'] as const
const tens = [['', ''], ['deci', 'N'], ['viginti', 'MS'], ['triginta', 'NS'], ['quadraginta', 'NS'], ['quinquaginta', 'NS'], ['sexaginta', 'N'], ['septuaginta', 'N'], ['octoginta', 'MX'], ['nonaginta', '']] as const
const hundreds = [['', ''], ['centi', 'NX'], ['ducenti', 'N'], ['trecenti', 'NS'], ['quadringenti', 'NS'], ['quingenti', 'NS'], ['sescenti', 'N'], ['septingenti', 'N'], ['octingenti', 'MX'], ['nongenti', '']] as const
const simpleOnes=['','un','duo','','quattuor','quin','','','octo',''] as const
function smallIllion(n: number): string {
  if (n < 20) return smallNames[n - 1]
  const one = n % 10, ten = Math.floor(n / 10) % 10, hundred = Math.floor(n / 100)
  const flags: string = (ten ? tens[ten] : hundreds[hundred])[1]
  const prefix=one===3?(flags.includes('S')?'tres':'tre'):one===6?(flags.includes('S')?'ses':flags.includes('X')?'sex':'se'):one===7?(flags.includes('M')?'septem':flags.includes('N')?'septen':'septe'):one===9?(flags.includes('M')?'novem':flags.includes('N')?'noven':'nove'):simpleOnes[one]
  return (prefix + tens[ten][0] + hundreds[hundred][0]).replace(/[ai]$/, '') + 'illion'
}
export function shortScaleName(group: number): string {
  if (!Number.isSafeInteger(group) || group < 1) throw new RangeError('Invalid short-scale group.')
  if (group === 1) return 'Thousand'
  const chunks: number[] = []
  for (let n = group - 1; n > 0; n = Math.floor(n / 1000)) chunks.push(n % 1000)
  chunks.reverse()
  const name = chunks.map((n, i) => {
    const full = n === 0 ? 'nillion' : smallIllion(n)
    return i === chunks.length - 1 ? full : full.slice(0, -6) + 'illi'
  }).join('')
  return name[0].toUpperCase() + name.slice(1)
}
function grouped(value: Decimal, digits: number, mode: Exclude<NumberFormat, 'scientific'>): string {
  if (value.e < 3) return scientific(value, digits)
  const group = Math.floor(value.e / 3)
  // Compute a coefficient using only its bounded mantissa and exponent remainder.
  const coefficient = value.mul('1e-' + (group * 3)).toFixed()
  if (mode === 'standard') return group < suffixes.length ? coefficient + suffixes[group] : scientific(value, digits)
  return coefficient + (mode === 'letters' ? letters(group) : ' ' + shortScaleName(group))
}
export const NOTATIONS: Readonly<Record<NumberFormat, NumberNotation>> = Object.freeze({
  standard: Object.freeze({ id: 'standard', format: (v: Decimal, d: number) => grouped(v, d, 'standard') }),
  scientific: Object.freeze({ id: 'scientific', format: scientific }),
  letters: Object.freeze({ id: 'letters', format: (v: Decimal, d: number) => grouped(v, d, 'letters') }),
  silly: Object.freeze({ id: 'silly', format: (v: Decimal, d: number) => grouped(v, d, 'silly') }),
})
