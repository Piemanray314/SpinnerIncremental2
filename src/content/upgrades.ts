import { UPGRADE } from './upgradeIds'
import type { GlobalUpgrades, Price, UpgradeId } from '../game/types'

export type UpgradeDefinition = Readonly<{
  id: UpgradeId; name: string; category: 'Slots' | 'Wheels'; description: string; maxLevel: number
  cost: Readonly<{ kind: 'list'; prices: readonly Price[] }> | Readonly<{ kind: 'formula'; formula: 'faster' | 'lucky' | 'power' }>
  refundReset: 'level-only' | 'owner-policy-required'
  visibility?: Readonly<{minGuideStep:number}>
  requires?: UpgradeId
  grant?: 'addition' | 'multiplication'
}>
export const UPGRADES: readonly UpgradeDefinition[] = [
  { id: UPGRADE.anotherOne, visibility:{minGuideStep:6}, refundReset: 'owner-policy-required', name: 'Another one?', category: 'Wheels', description: 'Unlock Build, one support position, and a green addition support wheel. Equip it in Build.', maxLevel: 1, cost: { kind: 'list', prices: [{ pies: '100' }] }, grant: 'addition' },
  { id: UPGRADE.multipliers, visibility:{minGuideStep:7}, refundReset: 'owner-policy-required', name: 'Multipliers!', category: 'Wheels', description: 'Unlock a second support position and a blue multiplication support wheel. Equip it in Build.', maxLevel: 1, cost: { kind: 'list', prices: [{ pies: '150' }] }, requires: UPGRADE.anotherOne, grant: 'multiplication' },
  { id: UPGRADE.additionalWheelSlot, visibility:{minGuideStep:7}, refundReset: 'owner-policy-required', name: 'Additional Wheel Slot', category: 'Wheels', description: 'Add one support position, up to six. This does not grant another wheel.', maxLevel: 4, cost: { kind: 'list', prices: ['1000000000', '1e+40', '1e+1000', '1e+150000'].map(pies => ({ pies })) }, requires: UPGRADE.multipliers },
  { id: UPGRADE.tastyPies, visibility:{minGuideStep:2}, refundReset: 'level-only', name: 'Tasty Pies', category: 'Slots', description: 'Each pie slot produces 1 extra pie per level.', maxLevel: 3, cost: { kind: 'list', prices: ['5', '50', '250'].map(pies => ({ pies })) } },
  { id: UPGRADE.scrumptiousPies, visibility:{minGuideStep:3}, refundReset: 'level-only', name: 'Scrumptious Pies', category: 'Slots', description: 'Each pie slot produces twice as many pies.', maxLevel: 1, cost: { kind: 'list', prices: [{ pies: '1000' }] } },
  { id: UPGRADE.economicBoom, visibility:{minGuideStep:3}, refundReset: 'level-only', name: 'Economic Boom', category: 'Slots', description: 'All resource slots produce +20% per level, up to +100%.', maxLevel: 5, cost: { kind: 'list', prices: ['500', '1500', '4500', '10000', '25000'].map(rotations => ({ rotations })) } },
  { id: UPGRADE.fasterWheels, visibility:{minGuideStep:7}, refundReset: 'level-only', name: 'Faster Wheels', category: 'Wheels', description: 'Spin duration ×0.95 per level. Minimum 1 second at Level 22.', maxLevel: 22, cost: { kind: 'formula', formula: 'faster' } },
  { id: UPGRADE.luckyWheels, visibility:{minGuideStep:7}, refundReset: 'level-only', name: 'Lucky Wheels', category: 'Wheels', description: 'All wheels gain +1 percentage point of Critical Chance per level.', maxLevel: 50, cost: { kind: 'formula', formula: 'lucky' } },
  { id: UPGRADE.powerWheels, visibility:{minGuideStep:7}, refundReset: 'level-only', name: 'Power Wheels', category: 'Wheels', description: 'Critical Multiplier ×1.1 per level. Starts at ×3.', maxLevel: 50, cost: { kind: 'formula', formula: 'power' } },
  { id: UPGRADE.spinningForSlots, visibility:{minGuideStep:3}, refundReset: 'owner-policy-required', name: 'Spinning for Slots', category: 'Slots', description: 'Unlock Slotcha.', maxLevel: 1, cost: { kind: 'list', prices: [{ pies: '10000' }] } },
  { id: UPGRADE.infiniteEnergyGlitch, visibility:{minGuideStep:7}, refundReset: 'owner-policy-required', name: 'Infinite Energy Glitch', category: 'Wheels', description: 'Unlock automatic spins with a 1 second delay after each spin.', maxLevel: 1, cost: { kind: 'list', prices: [{ rotations: '10000' }] } },
]
export const freshUpgrades = (): GlobalUpgrades => ({ [UPGRADE.tastyPies]: 0, [UPGRADE.scrumptiousPies]: 0, [UPGRADE.economicBoom]: 0, [UPGRADE.fasterWheels]: 0, [UPGRADE.luckyWheels]: 0, [UPGRADE.powerWheels]: 0, [UPGRADE.anotherOne]: 0, [UPGRADE.multipliers]: 0, [UPGRADE.additionalWheelSlot]: 0, [UPGRADE.spinningForSlots]: 0, [UPGRADE.infiniteEnergyGlitch]: 0 })
