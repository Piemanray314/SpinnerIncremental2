import { UPGRADE } from './upgradeIds'
// Frozen arithmetic for formats 5 and 6 (which extends wheel levels to zero).
// Do not edit old snapshot
// semantics when current balance/content changes; add an explicit new format.
export const SPIN_RULES_V1 = Object.freeze({
  spinMs: 3000, minimumSpinMs: 1000, fullTurns: 3, fasterFactor: '0.95',
  levelsPerTier: 100, supportLevelPercent: '0.1', wheelBase: '2',
  baseCriticalMultiplier: '3', powerCriticalFactor: '1.1',
})
export const SPIN_UPGRADE_CAPS = Object.freeze({ [UPGRADE.tastyPies]: 3, [UPGRADE.scrumptiousPies]: 1, [UPGRADE.economicBoom]: 5, [UPGRADE.fasterWheels]: 22, [UPGRADE.luckyWheels]: 50, [UPGRADE.powerWheels]: 50 })
