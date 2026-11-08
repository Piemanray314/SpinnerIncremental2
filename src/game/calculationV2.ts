import { qualitySlotCalculation } from './qualitySlotCore'
import { intrinsicSlotValueV1 as intrinsicSlotValue } from './itemMath'
import { amount, decimal } from './numbers'
import { assertNever } from './errors'
import type { Currency, ItemType, SlotDefinition, SlotInstance, SpinUpgrades, Trace } from './types'
export function wheelScaling(level: number, type: ItemType) {
  switch (type) {
    case 'Resource':
      return amount(decimal(2).pow(level))
    case 'Support':
      return amount(decimal('1.4').pow(level))
    case 'Modifier':
      return '1' // No invented modifier level scaling.
    default:
      return assertNever(type, 'Wheel type')
  }
}
export function slotCalculationV2(
  slot: Pick<SlotInstance, 'id' | 'level' | 'quality' | 'purity'>,
  definition: Pick<SlotDefinition, 'effect' | 'levelRule'>,
  wheelLevel: number,
  wheelType: ItemType,
  upgrades: SpinUpgrades,
  currency: Currency = 'pies',
): Trace {
  return qualitySlotCalculation(
    slot,
    definition,
    wheelLevel,
    wheelType,
    upgrades,
    currency,
    intrinsicSlotValue,
    wheelScaling,
  )
}
