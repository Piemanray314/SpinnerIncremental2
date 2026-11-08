import { nonPieTerms as terms, resourceSlotCalculation } from './resourceSlotCore'
export { compressedScale, wheelScaling } from './resourceSlotCore'
type Inputs = Parameters<typeof terms>
// Frozen Play 13: Addition wheel growth is true production.
export const nonPieTerms = (...args: OmitLast<Inputs>) => terms(...args, true)
type OmitLast<T extends unknown[]> = T extends [...infer Rest, unknown] ? Rest : never
export function slotCalculationV6(
  slot: Inputs[0],
  definition: Inputs[1],
  wheelLevel: Inputs[2],
  wheelType: Inputs[3],
  upgrades: Inputs[4],
  currency: Inputs[5] = 'pies',
) {
  return resourceSlotCalculation(slot, definition, wheelLevel, wheelType, upgrades, currency, true)
}
