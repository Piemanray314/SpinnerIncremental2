import { amount, decimal } from './numbers'
import type { WheelInstance } from './types'

// Frozen pre-Level-0 price interpretation, used only to validate retained payments.
export function originalWheelPrice(x: number): string {
  const n = decimal(x)
  return amount(n.pow(3).plus(2).times(n.plus(100).div(100).pow(n.pow(2))).floor())
}
export const currentWheelPrice = (x: number) => amount(decimal(originalWheelPrice(x)).times(100))
export function expectedWheelPayment(wheel: WheelInstance): string {
  if (wheel.level === 0) return '0'
  return wheel.priceRevision === 'wheel-1' ? originalWheelPrice(wheel.level) : currentWheelPrice(wheel.level - 1)
}
