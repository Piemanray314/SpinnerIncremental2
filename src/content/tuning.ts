/** Owner-approved development rules, November 6, 2026.
 * Capacity values and support-slot level effects remain provisional.
 */
import { SPIN_RULES_V1 } from './spinRules'
export const TUNING = Object.freeze({
  ...SPIN_RULES_V1, revision: 'development-4',
  slotCapacity: 1, mainCapacity: 4, supportCapacity: 1,
})
