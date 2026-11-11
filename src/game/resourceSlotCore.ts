import { assertLogarithmicFactor } from './logarithmicMultiplier'
import { UPGRADE } from '../content/upgradeIds'
import { slotCalculationV4 } from './calculationV4'
import { intrinsicSlotValue, assertItemRatings } from './itemMath'
import { amount, decimal } from './numbers'
import { leaf, operation } from './calculationV1'
import { assertNever, ConfigurationError } from './errors'
import type { Currency, ItemType, SlotDefinition, SlotInstance, SpinUpgrades, Trace } from './types'
type Slot = Pick<SlotInstance, 'id' | 'level' | 'quality' | 'purity'>
type Definition = Pick<SlotDefinition, 'effect' | 'levelRule'>
// Frozen Play12/13 mechanics; the version wrapper selects Addition wheel growth.
export function wheelScaling(level: number, type: ItemType, currency: Currency) {
  switch (type) {
    case 'Resource':
      return amount(
        currency === 'pies' ? decimal(2).pow(level) : decimal(level).times('.5').plus(1),
      )
    case 'Support':
      return amount(decimal('1.4').pow(level))
    case 'Modifier':
      return '1'
    default:
      return assertNever(type, 'Wheel type')
  }
}
export function compressedScale(
  other: Trace,
  source: string,
  currency: Currency,
  target: Trace['target'],
): Trace {
  assertLogarithmicFactor(other.value)
  return operation(
    'add',
    [
      leaf('1', 'Neutral Factor', source, currency, 'factor', target, 'resource.neutralFactor'),
      operation(
        'log',
        [
          other,
          leaf('10', 'Logarithm Base', source, currency, 'count', target, 'resource.logBase'),
        ],
        'Logarithm of Other Factors',
        source,
        currency,
        'factor',
        target,
        'resource.logarithm',
      ),
    ],
    'Non-Pie Factors',
    source,
    currency,
    'factor',
    target,
    'resource.compression',
  )
}
export function nonPieTerms(
  slot: Slot,
  definition: Definition,
  wheelLevel: number,
  wheelType: ItemType,
  upgrades: SpinUpgrades,
  currency: Currency,
  additionWheelGrowth: boolean,
) {
  assertItemRatings(slot.quality, slot.purity)
  const effect = definition.effect
  if (currency === 'pies' || (effect.type !== 'resource' && effect.type !== 'add'))
    throw new ConfigurationError('RESOURCE_TERMS', 'Expected a non-pie additive contribution.')
  let intrinsic: string
  switch (definition.levelRule) {
    case 'quality-level':
      intrinsic = intrinsicSlotValue(effect.value, effect.type, slot.level, slot.quality)
      break
    case 'none':
      intrinsic = effect.value
      break
    case 'resource-flat':
    case 'support-percent':
      throw new ConfigurationError(
        'LEVEL_INTERPRETATION',
        'Legacy level rules require a retained interpretation.',
      )
    default:
      return assertNever(definition.levelRule, 'Slot level rule')
  }
  const base = leaf(
    intrinsic,
    'Base, Quality and Level',
    slot.id,
    currency,
    currency,
    'slot',
    'slot.intrinsic',
  ) // No non-pie type flat is currently defined.
  const trueScale = leaf(
    wheelType === 'Resource' || (additionWheelGrowth && effect.type === 'add')
      ? wheelScaling(wheelLevel, wheelType, currency)
      : '1',
    'Wheel Level',
    slot.id,
    currency,
    'factor',
    'slot',
    'slot.trueScale',
  )
  const economic =
    effect.type === 'resource'
      ? amount(decimal(upgrades[UPGRADE.economicBoom]).times('.2').plus(1))
      : '1'
  const other = operation(
    'multiply',
    [
      leaf(economic, 'Economic Boom', slot.id, currency, 'factor', 'slot', 'slot.economicScale'),
      leaf(
        wheelType === 'Support' && (!additionWheelGrowth || effect.type !== 'add')
          ? wheelScaling(wheelLevel, wheelType, currency)
          : '1',
        'Support Wheel Level',
        slot.id,
        currency,
        'factor',
        'slot',
        'slot.wheelScale',
      ),
    ],
    'Other Slot Factors',
    slot.id,
    currency,
    'factor',
    'slot',
    'slot.otherScales',
  )
  return { base, trueScale, other }
}
export function resourceSlotCalculation(
  slot: Slot,
  definition: Definition,
  wheelLevel: number,
  wheelType: ItemType,
  upgrades: SpinUpgrades,
  currency: Currency,
  additionWheelGrowth: boolean,
): Trace {
  const effect = definition.effect
  if (effect.type === 'resource') currency = effect.currency
  if (currency === 'pies' || (effect.type !== 'resource' && effect.type !== 'add'))
    return slotCalculationV4(slot, definition, wheelLevel, wheelType, upgrades, currency)
  const { base, trueScale, other } = nonPieTerms(
    slot,
    definition,
    wheelLevel,
    wheelType,
    upgrades,
    currency,
    additionWheelGrowth,
  )
  return operation(
    'multiply',
    [
      operation(
        'multiply',
        [base, trueScale],
        'Wheel Level',
        slot.id,
        currency,
        currency,
        'slot',
        'slot.scaleStep',
      ),
      compressedScale(other, slot.id, currency, 'slot'),
    ],
    'Slot Effect',
    slot.id,
    currency,
    currency,
    'slot',
    'slot.scaleStep',
  )
}

export type NonPieTermsInput=Parameters<typeof nonPieTerms> extends [...infer Rest,unknown]?Rest:never
