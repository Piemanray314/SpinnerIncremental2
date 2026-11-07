import { slotCalculationV2 } from './calculationV2'
import { intrinsicSlotValue } from './itemMath'
import type { Currency, ItemType, SlotDefinition, SlotInstance, SpinUpgrades } from './types'

// Format 10 changes only intrinsic multiplier growth; trace terms and other effects stay identical.
export function slotCalculationV3(slot: Pick<SlotInstance, 'id' | 'level' | 'quality' | 'purity'>, definition: Pick<SlotDefinition, 'effect' | 'levelRule'>, wheelLevel: number, wheelType: ItemType, upgrades: SpinUpgrades, currency: Currency = 'pies') {
  const effect = definition.effect
  if (effect.type !== 'multiply' || definition.levelRule !== 'quality-level') return slotCalculationV2(slot, definition, wheelLevel, wheelType, upgrades, currency)
  const value = intrinsicSlotValue(effect.value, effect.type, slot.level, slot.quality)
  return slotCalculationV2(slot, { effect: { ...effect, value }, levelRule: 'none' }, wheelLevel, wheelType, upgrades, currency)
}
