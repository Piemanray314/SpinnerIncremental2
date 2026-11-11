import type {NonPieTermsInput} from './resourceSlotCore'
import { nonPieTerms as terms, resourceSlotCalculation } from './resourceSlotCore'
export { compressedScale, wheelScaling } from './resourceSlotCore'
type Inputs = Parameters<typeof terms>
// Frozen Play 12: Addition wheel growth belongs to compressed factors.
export const nonPieTerms = (...args: NonPieTermsInput) => terms(...args, false)
export function slotCalculationV5(
  slot: Inputs[0],
  definition: Inputs[1],
  wheelLevel: Inputs[2],
  wheelType: Inputs[3],
  upgrades: Inputs[4],
  currency: Inputs[5] = 'pies',
) {
  return resourceSlotCalculation(slot, definition, wheelLevel, wheelType, upgrades, currency, false)
}
