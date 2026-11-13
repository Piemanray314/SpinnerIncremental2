import {SAVE_LIMITS} from './limits'
import {interpretation,supportedInterpretation} from './interpretations'
import { validateComboInputs } from './combos'
import { SLOT_COLORS } from '../content/slotColors'
import { validItemRating,validWheelRating } from './itemMath'
import { UPGRADE } from '../content/upgradeIds'
import { SPIN_RULES_V1, SPIN_UPGRADE_CAPS } from '../content/spinRules'
import { CalculationError } from './errors'
import { landedIndex, normalize } from './geometry'
import { isAmount } from './numbers'
import { leaf, spinDuration } from './calculationV1'
import { sameCritical, sameTrace } from './traceComparison'
import { SPIN_CURRENCIES as CURRENCIES } from './types'
import type { Spin, SpinUpgrades } from './types'

const object = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const integer = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) >= 0
const text = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 128
const angle = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 360
function check(valid: unknown, id: string, message: string): asserts valid { if (!valid) throw new CalculationError(id, id + ": " + message) }
const UPGRADE_CAP_ENTRIES = Object.freeze(Object.entries(SPIN_UPGRADE_CAPS))
export function validateSpinUpgrades(value: unknown): asserts value is SpinUpgrades {
  check(object(value) && Object.keys(value).length === UPGRADE_CAP_ENTRIES.length && UPGRADE_CAP_ENTRIES.every(([id, max]) => integer(value[id]) && value[id] <= max), 'SPIN_UPGRADES', 'Invalid saved calculation upgrade inputs.')
}
export function snapshotUpgrades(value: SpinUpgrades): SpinUpgrades {
  return { [UPGRADE.tastyPies]: value[UPGRADE.tastyPies], [UPGRADE.scrumptiousPies]: value[UPGRADE.scrumptiousPies], [UPGRADE.economicBoom]: value[UPGRADE.economicBoom], [UPGRADE.fasterWheels]: value[UPGRADE.fasterWheels], [UPGRADE.luckyWheels]: value[UPGRADE.luckyWheels], [UPGRADE.powerWheels]: value[UPGRADE.powerWheels] }
}
// Explicit frozen interpretations, independent of current catalogs, prices,
// ownership, names, and purchase levels. Both pending and session history use them.
export function validateSpinSnapshot(spin: Spin): void {
  check(object(spin), 'SPIN_SHAPE', 'Invalid spin snapshot.')
  validateSpinUpgrades(spin.upgrades)
  check(spin.calculationVersion>=15||spin.mainCurrency!=='scraps'&&spin.landings.every(l=>l.currency!=='scraps'),'SPIN_CURRENCY','Scraps require a supported interpretation.')
  check(supportedInterpretation(spin.calculationVersion) && integer(spin.id) && spin.id > 0 && typeof spin.startedAt === 'number' && Number.isFinite(spin.startedAt) && spin.startedAt >= 0 && spin.durationMs === spinDuration(spin.upgrades) && CURRENCIES.some(c=>c===spin.mainCurrency), 'SPIN_SCHEMA', 'Invalid spin timing or interpretation.')
  check(Array.isArray(spin.landings) && spin.landings.length > 0 && spin.landings.length <= 64, 'LANDING_SCHEMA', 'Invalid wheel outcomes.')
  check(new Set(spin.landings.map(l => l?.wheelId)).size === spin.landings.length, 'LANDING_ORDER', 'Duplicate wheel outcomes.')
  if(spin.calculationVersion>=8)validateComboInputs(spin.comboUpgrades)
  if(spin.calculationVersion>=9)check(typeof spin.comboRotations==='boolean'&&(!spin.comboRotations||spin.comboUpgrades!.unlocked),'COMBO_ROTATIONS','Invalid frozen Combo Rotations unlock.')
  const policy=interpretation(spin.calculationVersion)
  const slots = spin.landings.flatMap(l => l?.slotId === null ? [] : [l?.slotId])
  check(new Set(slots).size === slots.length, 'LANDING_ORDER', 'Duplicate landed slot identities.')
  const main = spin.landings[0]
  check(main?.operation === 'none' || main?.operation === 'resource', 'LANDING_MAIN', 'Invalid main resource operation.')
  if (main.operation === 'resource') check(main.currency === spin.mainCurrency, 'LANDING_TARGET', 'Invalid main currency.')
  for (const l of spin.landings) {
    check(object(l) && text(l.wheelId) && text(l.wheelDefinitionId) && text(l.wheelName) && text(l.wheelColor) && integer(l.wheelLevel) && l.wheelLevel >= (spin.calculationVersion === 5 ? 1 : 0) && text(l.slotName) && integer(l.positionCount) && l.positionCount > 0 && l.positionCount <= SAVE_LIMITS.positions && integer(l.index) && l.index < l.positionCount && angle(l.from) && angle(l.to) && typeof l.travel === 'number' && Number.isFinite(l.travel) && CURRENCIES.some(c=>c===l.currency) && isAmount(l.value) && isAmount(l.base), 'LANDING_SCHEMA', 'Invalid landing snapshot.')
    check(landedIndex(l.to, l.positionCount) === l.index && l.travel >= SPIN_RULES_V1.fullTurns * 360 && l.travel < (SPIN_RULES_V1.fullTurns + 1) * 360 && Math.abs(normalize(l.from + l.travel) - l.to) < 1e-7, 'LANDING_GEOMETRY', 'Landing and actual travel disagree.')
    check(spin.calculationVersion>=19?integer(l.wheelBaseCriticalChance)&&l.wheelBaseCriticalChance!<=(spin.calculationVersion>=20?900:100)&&l.wheelBaseCriticalChance!%10===0:l.wheelBaseCriticalChance===undefined,'WHEEL_CRITICAL_BASE','Invalid frozen base critical chance.')
    check(object(l.critical) && integer(l.critical.chance) && sameCritical(l.critical, policy.critical(l.wheelId,l.wheelLevel,spin.upgrades,l.critical.roll,l.slotId!==null,l.wheelBaseCriticalChance)), 'CRITICAL_RESULT', 'Critical rolls and their calculation disagree.')
    if (spin.calculationVersion >= 7) check((spin.calculationVersion>=20?validWheelRating:validItemRating)(l.wheelQuality) && (spin.calculationVersion>=20?validWheelRating:validItemRating)(l.wheelPurity) && ['Resource', 'Support', 'Modifier'].includes(l.wheelType!) && (l.slotId === null ? l.slotQuality === 0 && l.slotPurity === 0 : validItemRating(l.slotQuality) && validItemRating(l.slotPurity)), 'ITEM_QUALITY_PURITY', 'Invalid frozen quality/purity or wheel type.')
    if(spin.calculationVersion>=8){
      check(l.slotId===null?l.slotColor===null:typeof l.slotColor==='string'&&Object.hasOwn(SLOT_COLORS,l.slotColor),'COMBO_COLOR','Invalid accepted slot color.')
      check(object(l.combo),'COMBO_RESULT','Missing accepted combo result.')
      const combo=policy.combo(l.wheelId,l.combo.previous,l.slotColor!,spin.comboUpgrades!)
      check(l.combo.color===combo.color&&l.combo.count===combo.count&&sameTrace(l.combo.calculation,combo.calculation),'COMBO_RESULT','Combo result disagrees with its frozen inputs.')
    }
    let expected
    if (l.slotId === null) {
      check(l.slotDefinitionId === null && l.effect === null && l.levelRule === 'none' && l.operation === 'none' && l.base === '0' && l.slotLevel === 0 && l.slotTier === 0 && l.currency === spin.mainCurrency, 'EMPTY_EFFECT', 'An empty position cannot apply an effect.')
      expected = leaf('0', 'Empty Position', l.wheelId, l.currency, l.currency, 'slot', 'slot.empty')
    } else {
      check(text(l.slotId) && text(l.slotDefinitionId) && integer(l.slotLevel) && l.slotLevel >= 1 && integer(l.slotTier) && l.slotTier >= 1 && Number.isSafeInteger(l.slotTier * SPIN_RULES_V1.levelsPerTier) && l.slotLevel <= l.slotTier * SPIN_RULES_V1.levelsPerTier, 'LANDING_VALUE', 'Invalid slot snapshot.')
      const effect = l.effect
      check(object(effect) && ['resource', 'add', 'multiply'].includes(effect.type) && isAmount(effect.value) && (spin.calculationVersion >= 7 ? ['quality-level', 'none'] : ['resource-flat', 'support-percent', 'none']).includes(l.levelRule), 'LANDING_EFFECT', 'Unsupported saved effect or level handler.')
      check(effect.type === 'resource' ? CURRENCIES.some(c=>c===effect.currency) : 'target' in effect && (effect.target === 'main' || CURRENCIES.some(c=>c===effect.target)), 'LANDING_TARGET', 'Invalid saved effect targeting.')
      const currency = effect.type === 'resource' ? effect.currency : 'target' in effect && effect.target !== 'main' ? effect.target : spin.mainCurrency
      check(l.operation === effect.type && l.base === effect.value && l.currency === currency, 'LANDING_VALUE', 'The landing disagrees with its saved effect.')
      expected = policy.slot({id:l.slotId,level:l.slotLevel,quality:l.slotQuality!,purity:l.slotPurity!},{effect,levelRule:l.levelRule},l.wheelLevel,l.wheelType!,spin.upgrades,l.currency)
    }
    check(l.value === expected.value && sameTrace(l.calculation, expected), 'LANDING_VALUE', 'The slot result disagrees with its calculation.')
  }
  check(spin.calculationVersion>=16?Array.isArray(spin.muffins)&&spin.muffins.length===3&&spin.muffins.every(x=>Number.isInteger(x)&&x>=0&&x<=1000):spin.muffins===undefined,'MUFFIN_INPUTS','Invalid accepted muffin levels.')
  check(spin.calculationVersion>=17?integer(spin.feeds)&&spin.feeds!<Number.MAX_SAFE_INTEGER:spin.feeds===undefined,'FEED_INPUTS','Invalid accepted feed count.')
  const expected = policy.rewards(spin.landings,spin.comboUpgrades,spin.upgrades,spin.comboRotations,spin.muffins,spin.feeds)
  check(spin.calculationVersion>=15?!!spin.scraps&&!!expected.scraps&&sameTrace(spin.scraps,expected.scraps):spin.scraps===undefined,'REWARD_SCRAPS','Scrap rewards disagree with accepted interpretation.')
  check(sameTrace(spin.pies, expected.pies) && sameTrace(spin.rotations, expected.rotations) && sameTrace(spin.globalMultiplier, expected.globalMultiplier), 'REWARD_TRACE', 'The reward disagrees with its calculation.')
}
