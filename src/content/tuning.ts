import { COMBO_RULES_V1 } from './comboRules'
/** Owner-approved development rules, November 6, 2026.
 * Frame budgets remain provisional; current item formulas live in game/itemMath.
 */
import { SPIN_RULES_V1 } from './spinRules'
export const TUNING = Object.freeze({
  ...SPIN_RULES_V1, revision: 'development-4',
  mainCapacity: 4, baseCriticalMultiplier:COMBO_RULES_V1.baseCriticalMultiplier,
})
