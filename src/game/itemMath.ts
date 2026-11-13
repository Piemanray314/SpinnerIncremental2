import { amount, decimal } from './numbers'
import type { Amount } from './numbers'
import { CalculationError, NumericRangeError, assertNever } from './errors'

export const validItemRating = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 20
export const validWheelRating=(value:unknown):value is number=>Number.isInteger(value)&&Number(value)>=1&&Number(value)<=91
export function assertItemRatings(quality: number, purity: number): void {
  if (!validItemRating(quality) || !validItemRating(purity)) throw new CalculationError('ITEM_QUALITY_PURITY', 'Quality and purity must be integers from 1 to 20.')
}
function inputs(base: Amount, quality: number, purity: number,extended=false) {
  if(extended){if(!validWheelRating(quality)||!validWheelRating(purity))throw new CalculationError('ITEM_QUALITY_PURITY','Invalid wheel quality/purity.')}else assertItemRatings(quality, purity)
  const b = decimal(base)
  if (!b.isFinite() || b.lte(0)) throw new CalculationError('ITEM_BASE', 'Item base value must be positive.')
  return b
}
export function itemPriceFactor(quality:number,purity:number):Amount {
  assertItemRatings(quality,purity)
  return amount(decimal(10).pow(decimal(quality-1).div(decimal(purity).sqrt())).times(decimal(quality).pow(2)).clamp(1,Infinity))
}
function levelInput(level: number, minimum: number) { if (!Number.isSafeInteger(level) || level < minimum) throw new CalculationError('ITEM_LEVEL', 'Invalid item level.') }
const priceInputs = new Map<string,{root:ReturnType<typeof decimal>;slotPower:ReturnType<typeof decimal>;wheelPower:ReturnType<typeof decimal>;factor:Amount}>()
function preparedPrice(base:Amount,quality:number,purity:number,extended=false){
 const key=JSON.stringify([base,quality,purity,extended]),cached=priceInputs.get(key)
 if(cached)return cached
 const value=inputs(base,quality,purity,extended)
 const prepared={root:value.sqrt(),slotPower:decimal(5+quality).div(10+purity).sqrt(),wheelPower:decimal(5+quality).div(5+purity),factor:amount(decimal(10).pow(decimal(quality-1).div(decimal(purity).sqrt())).times(decimal(quality).pow(2)).clamp(1,Infinity))}
 if(priceInputs.size>=256)priceInputs.delete(priceInputs.keys().next().value!)
 priceInputs.set(key,prepared);return prepared
}
export function slotPriceAt(level:number,base:Amount,quality:number,purity:number):Amount{
 levelInput(level,1)
 const p=preparedPrice(base,quality,purity),x=decimal(level).plus(1)
 return amount(p.root.times(x.pow(2).plus(4)).div(4).times(x.plus(100).div(100).pow(x.div(4).times(p.slotPower))).floor().clamp(1,Infinity).times(p.factor))
}
export function previousWheelPriceAt(level: number, base: Amount, quality: number, purity: number): Amount {
  levelInput(level, 0)
  const b = inputs(base, quality, purity), x = decimal(level)
  return amount(b.sqrt().times(x.pow(3).plus(3)).times(x.plus(100).div(100).pow(x.pow(2).times(decimal(5 + quality).div(5 + purity)))).floor().times(100))
}
// Accepted formats 7..9 retain the original multiplier coefficient.
export function intrinsicSlotValueV1(base: Amount, kind: 'resource' | 'add' | 'multiply', level: number, quality: number): Amount {
  return intrinsicValue(base, kind, level, quality, 5)
}
export function intrinsicSlotValue(base: Amount, kind: 'resource' | 'add' | 'multiply', level: number, quality: number): Amount {
  return intrinsicValue(base, kind, level, quality, kind === 'multiply' ? 100 : 5)
}
function intrinsicValue(base: Amount, kind: 'resource' | 'add' | 'multiply', level: number, quality: number, divisor: number): Amount {
  levelInput(level, 1)
  if(!validItemRating(quality))throw new CalculationError('ITEM_QUALITY_PURITY','Quality and purity must be integers from 1 to 20.')
  const b=decimal(base),q=decimal(quality),x=decimal(level)
  if(!b.isFinite()||b.lte(0))throw new CalculationError('ITEM_BASE','Item base value must be positive.')
  let denominator: number, power: string
  switch (kind) {
    case 'resource': denominator = 100; power = '1.5'; break
    case 'add': denominator = 100; power = '1.2'; break
    case 'multiply': denominator = 300; power = '2'; break
    default: return assertNever(kind, 'Intrinsic slot formula')
  }
  const exponent = q.div(20).plus(power)
  const growth = q.pow(q.div(8)).times(x).times(x.plus(denominator - 1).div(denominator).pow(exponent)).floor()
  return amount(kind === 'resource' ? b.times(growth) : b.plus(q.times(b).div(divisor).times(growth)))
}
export function capacityFor(base: Amount, kind: 'resource' | 'add' | 'multiply', quality: number, purity: number): number {
  const b = inputs(base, quality, purity)
  let argument = b, factor: number
  switch (kind) {
    case 'resource': factor = 1; break
    case 'add': argument = b.minus(2); factor = 2; break
    case 'multiply': argument = b.minus(2); factor = 4; break
    default: return assertNever(kind, 'Slot capacity formula')
  }
  const logged = kind !== 'resource' && b.lte(2) ? decimal(1) : argument.log(10).times(factor).floor().clamp(1,Infinity)
  const capacity = decimal(quality).times(purity).sqrt().times(logged).ceil().clamp(1, Infinity).toNumber()
  if (!Number.isSafeInteger(capacity)) throw new NumericRangeError()
  return capacity
}

// Frozen wheel-4 pricing keeps already-paid amounts verifiable.
export function wheelPriceAtV1(level:number,base:Amount,quality:number,purity:number):Amount{return amount(decimal(previousWheelPriceAt(level,base,quality,purity)).times(decimal(10).pow(purity+quality-2)))}
// Current individual prices multiply only after the owner's existing floor/scaling.
export function wheelPriceAt(level:number,base:Amount,quality:number,purity:number,extended=false):Amount{
 levelInput(level,0);const p=preparedPrice(base,quality,purity,extended),x=decimal(level).plus(1)
 const previous=amount(p.root.times(x.pow(3).plus(3)).times(x.plus(100).div(100).pow(x.pow(2).times(p.wheelPower))).floor().times(100))
 return amount(decimal(previous).times(p.factor))
}
export function capacityBonusAtLevel(level:number):number {
 levelInput(level,0);const result=decimal(level).plus(1).pow(2).div(4).floor().toNumber()
 if(!Number.isSafeInteger(result))throw new NumericRangeError()
 return result
}

// Frozen wheel-5 receipts retain the previous current-level, half-purity curve.
export function wheelPriceAtV2(level:number,base:Amount,quality:number,purity:number):Amount{return amount(decimal(previousWheelPriceAt(level,base,quality,purity)).times(decimal(10).pow(Math.max(0,quality+Math.floor(purity/2)-2))))}
