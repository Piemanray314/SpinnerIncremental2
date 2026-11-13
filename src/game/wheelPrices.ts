import { amount, decimal } from './numbers'
import { assertNever } from './errors'
import { wheelPriceAt,wheelPriceAtV2,wheelPriceAtV1,previousWheelPriceAt } from './itemMath'
import { wheelDefinition } from './entities'
import type { WheelInstance } from './types'

// Frozen pre-Level-0 price interpretation, used only to validate retained payments.
function originalWheelPrice(x: number): string {
  const n = decimal(x)
  return amount(n.pow(3).plus(2).times(n.plus(100).div(100).pow(n.pow(2))).floor())
}
const levelZeroWheelPrice = (x: number) => amount(decimal(originalWheelPrice(x)).times(100))
function calculateWheelPayment(wheel: WheelInstance): string {
  if (wheel.level === 0) return '0'
  switch (wheel.priceRevision) {
    case 'wheel-1': return originalWheelPrice(wheel.level)
    case 'wheel-2': return levelZeroWheelPrice(wheel.level - 1)
    case 'wheel-3': return previousWheelPriceAt(wheel.level-1,'1',wheel.quality,wheel.purity)
    case 'wheel-4':return wheelPriceAtV1(wheel.level-1,'1',wheel.quality,wheel.purity)
    case 'wheel-5':return wheelPriceAtV2(wheel.level-1,'1',wheel.quality,wheel.purity)
    case 'wheel-6':return wheelPriceAt(wheel.level-1,'1',wheel.quality,wheel.purity,!!wheel.wheelcha)
    default: return assertNever(wheel.priceRevision, 'Wheel payment interpretation')
  }
}

export const currentWheelPrice = (level: number, wheel?: WheelInstance) => wheelPriceAt(level, wheel ? wheelDefinition(wheel).baseValue : '1', wheel?.quality ?? 1, wheel?.purity ?? 1,!!wheel?.wheelcha)

const paymentCache=new Map<string,string>()
export function expectedWheelPayment(wheel:WheelInstance):string{
 const key=JSON.stringify([wheel.priceRevision,wheel.level,wheel.quality,wheel.purity,!!wheel.wheelcha]),cached=paymentCache.get(key)
 if(cached!==undefined)return cached
 const value=calculateWheelPayment(wheel)
 if(paymentCache.size>=1024)paymentCache.delete(paymentCache.keys().next().value!)
 paymentCache.set(key,value);return value
}
