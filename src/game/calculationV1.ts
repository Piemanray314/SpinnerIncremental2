import { UPGRADE } from '../content/upgradeIds'
// Shared frozen arithmetic for formats 5/6: do not replace saved interpretation with current
// catalog lookups or changed coefficients. See docs/SAVE_COMPATIBILITY.md.
import { SPIN_RULES_V1 as TUNING } from '../content/spinRules'
import { amount, decimal, plus, times } from './numbers'
import { assertNever, CalculationError, ConfigurationError } from './errors'
import type { TraceTerm } from './terms'
import type { Amount } from './numbers'
import type { Currency, SpinUpgrades, Landing, SlotInstance, SlotDefinition, Trace } from './types'

export function leaf(value: Amount, label: string, source: string, currency: Currency = 'pies', unit: Trace['unit'] = currency, target: Trace['target'] = 'slot', term: TraceTerm = 'literal'): Trace {
  return { term, op: 'value', label, source, currency, unit, target, value, children: [] }
}
export function operation(op: Exclude<Trace['op'], 'value'>, children: [Trace, Trace], label: string, source: string, currency: Currency = 'pies', unit: Trace['unit'] = currency, target: Trace['target'] = 'slot', term: TraceTerm = 'literal'): Trace {
  const [left, right] = children
  let value: Amount
  switch (op) {
    case 'add': value = plus(left.value, right.value); break
    case 'multiply': value = times(left.value, right.value); break
    case 'power': value = amount(decimal(left.value).pow(right.value)); break
    case 'log': value = amount(decimal(left.value).log(decimal(right.value))); break
    case 'divide': value = amount(decimal(left.value).div(right.value)); break
    default: return assertNever(op, 'Trace operation')
  }
  return { term, op, label, source, currency, unit, target, value, children }
}
export const wheelMultiplier = (level: number) => amount(decimal(TUNING.wheelBase).pow(level))
export const spinDuration = (upgrades: SpinUpgrades) => Math.max(TUNING.minimumSpinMs, decimal(TUNING.spinMs).times(decimal(TUNING.fasterFactor).pow(upgrades[UPGRADE.fasterWheels])).toNumber())
export function slotCalculationV1(slot: Pick<SlotInstance, 'id' | 'level'>, definition: Pick<SlotDefinition, 'effect' | 'levelRule'>, wheelLevel: number, upgrades: SpinUpgrades, currency: Currency = 'pies'): Trace {
  const effect = definition.effect
  let unit: Trace['unit'], eligible: boolean
  switch (effect.type) {
    case 'resource': currency = effect.currency; unit = currency; eligible = true; break
    case 'add': unit = currency; eligible = true; break
    case 'multiply': unit = 'factor'; eligible = true; break
    case 'modifier': unit = 'factor'; eligible = false; break // Preview has no invented level scaling.
    default: return assertNever(effect, 'Slot calculation')
  }
  const source = slot.id
  let value = leaf(effect.value, 'Base Slot Value', source, currency, unit, 'slot', 'slot.base')
  // Independent additive terms and multiplier families stay separate in the tree.
  let individualFlat = '0', supportFactor = '1'
  switch (definition.levelRule) {
    case 'resource-flat': individualFlat = amount(slot.level - 1); break
    case 'support-percent': supportFactor = amount(decimal(slot.level - 1).times(TUNING.supportLevelPercent).plus(1)); break
    case 'quality-level': throw new ConfigurationError('LEVEL_INTERPRETATION', 'Quality level rules require calculation format 7.')
    case 'none': break
    default: return assertNever(definition.levelRule, 'Slot level rule')
  }
  const tastyFlat = effect.type === 'resource' && effect.currency === 'pies' ? amount(upgrades[UPGRADE.tastyPies]) : '0'
  value = operation('add', [value, leaf(individualFlat, 'Individual Level Flat Bonus', source, currency, unit, 'slot', 'slot.individualFlat')], 'Base + Individual Bonus', source, currency, unit, 'slot', 'slot.flatStep')
  value = operation('add', [value, leaf(tastyFlat, 'Tasty Pies Flat Bonus', source, currency, unit, 'slot', 'slot.tastyFlat')], 'Slot + Type Flat Bonus', source, currency, unit, 'slot', 'slot.flatStep')
  const scrumptious = effect.type === 'resource' && effect.currency === 'pies' ? amount(decimal(2).pow(upgrades[UPGRADE.scrumptiousPies])) : '1'
  const economic = effect.type === 'resource' ? amount(decimal(upgrades[UPGRADE.economicBoom]).times('0.2').plus(1)) : '1'
  for (const [factor, label, term] of [[supportFactor, 'Individual Support Level Multiplier', 'slot.supportScale'], [scrumptious, 'Scrumptious Pies Multiplier', 'slot.scrumptiousScale'], [economic, 'Economic Boom Multiplier', 'slot.economicScale'], [eligible ? wheelMultiplier(wheelLevel) : '1', 'Wheel Level Multiplier', 'slot.wheelScale']] as const) {
    value = operation('multiply', [value, leaf(factor, label, source, currency, 'factor', 'slot', term)], label, source, currency, unit, 'slot', 'slot.scaleStep')
  }
  return value
}
// Retained callers use the frozen default; format 8 explicitly supplies its base.
export function criticalCalculation(wheelId: string, wheelLevel: number, upgrades: SpinUpgrades, roll: number, baseCritical:Amount=TUNING.baseCriticalMultiplier) {
  if (!Number.isFinite(roll) || roll < 0 || roll >= 1) throw new CalculationError('RANDOM_SAMPLE', 'Random sample out of range.')
  const chance = wheelLevel + upgrades[UPGRADE.luckyWheels]
  const hits = Math.floor(chance / 100) + (roll < (chance % 100) / 100 ? 1 : 0)
  const multiplier = operation('multiply', [
    leaf(baseCritical, 'Base Critical Multiplier', wheelId, 'pies', 'factor', 'global', 'critical.base'),
    operation('power', [leaf(TUNING.powerCriticalFactor, 'Power Wheels Factor', wheelId, 'pies', 'factor', 'global', 'critical.powerBase'), leaf(amount(upgrades[UPGRADE.powerWheels]), 'Power Wheels Level', wheelId, 'pies', 'count', 'global', 'critical.powerLevel')], 'Power Wheels Multiplier', wheelId, 'pies', 'factor', 'global', 'critical.powerScale'),
  ], 'Critical Multiplier', wheelId, 'pies', 'factor', 'global', 'critical.magnitude')
  const calculation = operation('power', [multiplier, leaf(amount(hits), 'Critical Hits (' + chance + '% Chance)', wheelId, 'pies', 'count', 'global', 'critical.hits')], 'Wheel Critical Factor', wheelId, 'pies', 'factor', 'global', 'critical.scale')
  return { chance, roll, hits, calculation }
}
// Optional explicit global factor is used only by format 8; retained defaults stay identical.
export function calculate(landings: Landing[],extraGlobal?:Trace) {
  if (!landings.length) throw new CalculationError('LANDING_EMPTY', 'A main wheel is required.')
  const totals = { pies: leaf('0', 'Starting Resource Total', 'all', 'pies', 'pies', 'reward', 'reward.start'), rotations: leaf('0', 'Starting Resource Total', 'all', 'rotations', 'rotations', 'reward', 'reward.start') }
  let globalMultiplier = leaf('1', 'Starting Global Multiplier', 'all', 'pies', 'factor', 'global', 'global.start')
  for (const landing of landings) {
    const c = landing.currency
    if(c==='scraps'||c==='muffins')throw new ConfigurationError('EFFECT_UNSUPPORTED','Scraps is not supported by this spin interpretation.')
    switch (landing.operation) {
      case 'resource': case 'add': totals[c] = operation('add', [totals[c], landing.calculation], landing.wheelName + ': Add Resource', landing.wheelId, c, c, 'reward', 'reward.add'); break
      case 'multiply': totals[c] = operation('multiply', [totals[c], landing.calculation], landing.wheelName + ': Multiply Resource', landing.wheelId, c, c, 'reward', 'reward.multiply'); break
      case 'none': break
      case 'modifier': throw new ConfigurationError('EFFECT_UNSUPPORTED', 'Modifier reward behavior is not defined in this calculation interpretation.')
      default: return assertNever(landing.operation, 'Reward operation')
    }
    globalMultiplier = operation('multiply', [globalMultiplier, landing.critical.calculation], landing.wheelName + ': Global Critical Factor', landing.wheelId, 'pies', 'factor', 'global', 'global.step')
  }
  if(extraGlobal)globalMultiplier=operation('multiply',[globalMultiplier,extraGlobal],'Criticals & Combos','all','pies','factor','global','global.combo')
  const pies = operation('multiply', [totals.pies, globalMultiplier], 'Pies After Global Multipliers', 'all', 'pies', 'pies', 'reward', 'reward.pies')
  const resourceRotations = operation('multiply', [totals.rotations, globalMultiplier], 'Resource Rotations After Global Multipliers', 'all', 'rotations', 'rotations', 'reward', 'reward.resourceRotations')
  let travel = leaf('0', 'Starting Travel', 'all', 'rotations', 'degrees', 'travel', 'travel.start')
  for (const l of landings) travel = operation('add', [travel, leaf(amount(l.travel), l.wheelName + ': Actual Degrees', l.wheelId, 'rotations', 'degrees', 'travel', 'travel.degrees')], 'All Wheel Travel', 'all', 'rotations', 'degrees', 'travel', 'travel.sum')
  const physicalRotations = operation('divide', [travel, leaf('360', 'Degrees per Rotation', 'all', 'rotations', 'degrees', 'travel', 'travel.divisor')], 'Actual Rotations', 'all', 'rotations', 'rotations', 'travel', 'travel.rotations')
  const rotations = operation('add', [physicalRotations, resourceRotations], 'Total Rotations', 'all', 'rotations', 'rotations', 'reward', 'reward.rotations')
  return { pies, rotations, globalMultiplier }
}
export function traceLeaves(trace: Trace): Trace[] {
  return trace.op === 'value' ? [trace] : trace.children.flatMap(traceLeaves)
}
