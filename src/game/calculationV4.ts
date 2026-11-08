import { UPGRADE } from '../content/upgradeIds'
import { amount, decimal } from './numbers'
import { leaf, operation } from './calculationV1'
import { intrinsicSlotValue, assertItemRatings } from './itemMath'
import { assertNever, ConfigurationError } from './errors'
import type { Currency, ItemType, SlotDefinition, SlotInstance, SpinUpgrades, Trace } from './types'

// Format 11: currency-targeted wheel growth. Retained formats 7..10 stay frozen.
export function wheelScaling(level: number, type: ItemType, currency: Currency) {
  switch (type) {
    case 'Resource': return amount(decimal(currency === 'pies' ? '2' : '1.5').pow(level))
    case 'Support': return amount(decimal('1.4').pow(level))
    case 'Modifier': return '1' // No invented modifier level scaling.
    default: return assertNever(type, 'Wheel type')
  }
}
export function slotCalculationV4(slot: Pick<SlotInstance, 'id' | 'level' | 'quality' | 'purity'>, definition: Pick<SlotDefinition, 'effect' | 'levelRule'>, wheelLevel: number, wheelType: ItemType, upgrades: SpinUpgrades, currency: Currency = 'pies'): Trace {
  assertItemRatings(slot.quality, slot.purity)
  const effect = definition.effect
  if (effect.type === 'modifier') {
    if (definition.levelRule !== 'none') throw new ConfigurationError('EFFECT_UNSUPPORTED', 'Modifier level scaling is not defined.')
    return leaf(effect.value, 'Modifier Preview', slot.id, currency, 'factor', 'slot', 'slot.base')
  }
  const unit = effect.type === 'multiply' ? 'factor' : effect.type === 'resource' ? effect.currency : currency
  if (effect.type === 'resource') currency = effect.currency
  let intrinsic: string
  switch (definition.levelRule) {
    case 'quality-level': intrinsic = intrinsicSlotValue(effect.value, effect.type, slot.level, slot.quality); break
    case 'none': intrinsic = effect.value; break
    case 'resource-flat': case 'support-percent': throw new ConfigurationError('LEVEL_INTERPRETATION', 'Legacy level rules are only valid in retained calculations.')
    default: return assertNever(definition.levelRule, 'Slot level rule')
  }
  let value = leaf(intrinsic, 'Base, Quality and Level', slot.id, currency, unit, 'slot', 'slot.intrinsic')
  const tasty = effect.type === 'resource' && effect.currency === 'pies' ? amount(upgrades[UPGRADE.tastyPies]) : '0'
  value = operation('add', [value, leaf(tasty, 'Tasty Pies', slot.id, currency, unit, 'slot', 'slot.tastyFlat')], 'Value + Type Flat', slot.id, currency, unit, 'slot', 'slot.flatStep')
  const scrumptious = effect.type === 'resource' && effect.currency === 'pies' ? amount(decimal(2).pow(upgrades[UPGRADE.scrumptiousPies])) : '1'
  const economic = effect.type === 'resource' ? amount(decimal(upgrades[UPGRADE.economicBoom]).times('0.2').plus(1)) : '1'
  for (const [factor, label, term] of [[scrumptious, 'Scrumptious Pies', 'slot.scrumptiousScale'], [economic, 'Economic Boom', 'slot.economicScale'], [wheelScaling(wheelLevel, wheelType, currency), 'Wheel Level', 'slot.wheelScale']] as const) value = operation('multiply', [value, leaf(factor, label, slot.id, currency, 'factor', 'slot', term)], label, slot.id, currency, unit, 'slot', 'slot.scaleStep')
  return value
}
