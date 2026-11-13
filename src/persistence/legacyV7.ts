import {freshWheelcha} from '../game/wheelchaTypes'
import {emptyInactiveWheels} from '../game/wheelContents'
import {saveValidation} from './schema'
import {legacyFeedEarnings} from '../game/feedEarnings'
import {freshPrestige} from '../game/muffins'
import {GUI_SCALE} from '../content/guiScale'
import { protectLegacyItems } from './itemProtection'
import { freshCombo } from '../game/combos'
import { freshUpgrades } from '../content/upgrades'
import { UPGRADE_IDS } from '../content/upgradeIds'
import { expandLegacyFrames } from './frameTransition'
import { freshGuide } from '../game/guide'
import { freshPlaytime } from '../game/playtime'
// Frozen verbose schema-6/7 reader. Do not use for new writes.
import { reconcileCapacity } from './capacityMigration'
import { validateBeforeCapacityUpdate } from './schema'
import { freshSlotcha } from '../game/slotchaTypes'
import { legacySlotBase } from './legacyItemBase'
import { amount, decimal, isAmount } from '../game/numbers'
import { TUNING } from '../content/tuning'
import { TERMS } from '../game/terms'
import type { TraceTerm } from '../game/terms'
import { SPIN_CURRENCIES as CURRENCIES } from '../game/types'
import type { Diagnostic, GameState, GlobalUpgrades, UpgradeSpending, Costs, SlotEffect, Landing, Loadout, SlotInstance, Spin, Trace, WheelInstance, CriticalResult, SpinUpgrades } from '../game/types'
import { requireCheck, SaveProblem } from './errors'
import { record, validateUpgrades } from './schema'
import { boundInput } from './bounds'
import { migrateRules } from './rulesMigration'
import { RULES_POLICY } from '../content/revisions'
import type { RulesPolicy } from '../content/revisions'
import { NUMBER_FORMATS } from '../content/numberFormats'
import { SLOT_COLORS, legacySlotColor } from '../content/slotColors'
import { freshNotifications, NOTIFICATION_GROUPS } from '../game/notifications'
import type { Notifications } from '../game/types'
import { validateSpinUpgrades } from '../game/snapshots'
import { LEGACY_UPGRADE_MAP, LEGACY_V6_IDS, LEGACY_V7_IDS, LEGACY_SPIN_IDS } from '../content/upgradeIds'
interface StoredAmount { mantissa: string; exponent: number }

function encodeAmount(value: string): StoredAmount {
  requireCheck(isAmount(value), 'NUMERIC_ENCODING', 'Invalid canonical amount.')
  const [mantissa, exponent] = decimal(value).toExponential().split('e')
  return { mantissa, exponent: Number(exponent) }
}
function decodeAmount(raw: unknown): string {
  requireCheck(record(raw) && Object.keys(raw).length === 2 && typeof raw.mantissa === 'string' && /^(0|[1-9])(\.\d+)?$/.test(raw.mantissa) && raw.mantissa.length <= 64 && Number.isSafeInteger(raw.exponent) && Math.abs(Number(raw.exponent)) <= 1000000000000000, 'NUMERIC_ENCODING', 'Invalid mantissa/exponent amount.')
  const value = amount(raw.mantissa + 'e' + raw.exponent), canonical = encodeAmount(value)
  requireCheck(canonical.mantissa === raw.mantissa && canonical.exponent === raw.exponent, 'NUMERIC_ENCODING', 'Noncanonical mantissa/exponent amount.')
  return value
}
function object(raw: unknown): Record<string, unknown> { requireCheck(record(raw), 'SAVE_SHAPE', 'Invalid saved object.'); return raw }
function text(raw: unknown): string { requireCheck(typeof raw === 'string' && raw.length <= 512, 'SAVE_SHAPE', 'Invalid saved text.'); return raw }
function number(raw: unknown): number { requireCheck(typeof raw === 'number' && Number.isFinite(raw), 'SAVE_SHAPE', 'Invalid saved number.'); return raw }
function boolean(raw: unknown): boolean { requireCheck(typeof raw === 'boolean', 'SAVE_SETTINGS', 'Invalid saved setting.'); return raw }
function choice<T extends string>(raw: unknown, choices: readonly T[]): T { requireCheck(typeof raw === 'string' && choices.some(c => c === raw), 'SAVE_SHAPE', 'Unsupported saved calculation field.'); return raw as T }
function list<T>(raw: unknown, maximum: number, decode: (value: unknown) => T): T[] { requireCheck(Array.isArray(raw) && raw.length <= maximum, 'SAVE_SIZE', 'Invalid or oversized saved list.'); return Array.from(raw, decode) }
function readSlot(raw: unknown, legacy = false): SlotInstance {
  const r = object(raw), definitionId = text(r.definitionId)
  return { scrapProtected:false, id: text(r.id), definitionId, name: text(r.name), level: number(r.level), tier: number(r.tier), baseValue: legacySlotBase(definitionId), quality: 1, purity: 1, color: legacy ? legacySlotColor(definitionId) : choice(r.color, Object.keys(SLOT_COLORS) as (keyof typeof SLOT_COLORS)[]) }
}
function readWheel(raw: unknown, legacy = false): WheelInstance {
  const r = object(raw), level = number(r.level)
  if (legacy) requireCheck(Number.isSafeInteger(level) && level >= 1, 'FRAME_SCHEMA', 'Invalid previous wheel level.')
  return { scrapProtected:false, combo:freshCombo(), id: text(r.id), definitionId: text(r.definitionId), name: text(r.name), level: legacy ? level - 1 : level, quality: 1, purity: 1, slots: list(r.slots, 10000, id => id === null ? null : text(id)), angle: number(r.angle), lastUpgradeCost: decodeAmount(r.lastUpgradeCost), priceRevision: legacy ? 'wheel-1' : choice(r.priceRevision, ['wheel-1', 'wheel-2']) }
}
function readUpgrades(raw: unknown, legacy: boolean): GlobalUpgrades {
  const r = object(raw), ids = legacy ? LEGACY_V6_IDS : LEGACY_V7_IDS
  requireCheck(Object.keys(r).length === ids.length && ids.every(id => Object.hasOwn(r,id)), 'UPGRADE_SCHEMA', 'Invalid previous upgrade records.')
  const mapped = {...freshUpgrades(),...Object.fromEntries(LEGACY_V7_IDS.map(id => [LEGACY_UPGRADE_MAP[id], legacy && !LEGACY_V6_IDS.some(old => old === id) ? 0 : number(r[id])]))}
  validateUpgrades(mapped); return mapped
}
function readNotifications(raw: unknown): Notifications {
  const r = object(raw)
  requireCheck(Object.keys(r).length === 5, 'NOTIFICATIONS', 'Invalid notifications.')
  return { ...Object.fromEntries(NOTIFICATION_GROUPS.map(key => [key, list(r[key], key.endsWith('Slots') ? 256 : 64, text)])), slotcha: boolean(r.slotcha) } as Notifications
}
function readLoadout(raw: unknown): Loadout { const r = object(raw); return { mainWheelId: text(r.mainWheelId), supportWheelIds: list(r.supportWheelIds, 63, text) } }
function readDiagnostic(raw: unknown): Diagnostic { const r = object(raw); return { checkId: text(r.checkId), context: text(r.context), at: number(r.at) } }
function readTrace(raw: unknown): Trace {
  const r = object(raw), op = choice(r.op, ['value', 'add', 'multiply', 'divide', 'power'] as const)
  const children = list(r.children, 2, readTrace)
  requireCheck(children.length === (op === 'value' ? 0 : 2), 'TRACE_ARITY', 'Invalid calculation operands.')
  requireCheck(typeof r.term === 'string' && Object.hasOwn(TERMS, r.term), 'TRACE_TERM', 'Unknown calculation meaning.')
  return { term: r.term as TraceTerm, label: text(r.label), source: text(r.source), currency: choice(r.currency, CURRENCIES), target: choice(r.target, ['slot', 'reward', 'global', 'travel']), unit: choice(r.unit, [...CURRENCIES, 'factor', 'degrees', 'count']), value: decodeAmount(r.value), ...(op==='value'?{op,children:[] as const}:{op,children:[children[0],children[1]] as const}) }
}
function readCritical(raw: unknown): CriticalResult { const r = object(raw); return { chance: number(r.chance), roll: number(r.roll), hits: number(r.hits), calculation: readTrace(r.calculation) } }
function readLanding(raw: unknown): Landing {
  const r = object(raw)
  return { positionCount: number(r.positionCount), effect: readEffect(r.effect), levelRule: choice(r.levelRule, ['resource-flat', 'support-percent', 'none']), wheelId: text(r.wheelId), wheelDefinitionId: text(r.wheelDefinitionId), wheelName: text(r.wheelName), wheelColor: text(r.wheelColor), wheelLevel: number(r.wheelLevel),
    slotId: r.slotId === null ? null : text(r.slotId), slotDefinitionId: r.slotDefinitionId === null ? null : text(r.slotDefinitionId), slotName: text(r.slotName), slotLevel: number(r.slotLevel), slotTier: number(r.slotTier),
    index: number(r.index), from: number(r.from), travel: number(r.travel), to: number(r.to), operation: choice(r.operation, ['none', 'resource', 'add', 'multiply', 'modifier']), currency: choice(r.currency, CURRENCIES),
    base: decodeAmount(r.base), value: decodeAmount(r.value), calculation: readTrace(r.calculation), critical: readCritical(r.critical) }
}
function readSpin(raw: unknown): Spin | null {
  if (raw === null) return null
  const r = object(raw)
  if (typeof r.calculationVersion === 'number' && r.calculationVersion > 6) throw new SaveProblem('SAVE_NEWER', 'This calculation needs a newer version of the game. It has been left untouched.')
  requireCheck(r.calculationVersion === 5 || r.calculationVersion === 6, 'SPIN_SCHEMA', 'Unsupported saved calculation version.')
  const old = object(r.upgrades)
  requireCheck(Object.keys(old).length === LEGACY_SPIN_IDS.length && LEGACY_SPIN_IDS.every(id => Object.hasOwn(old,id)), 'SPIN_UPGRADES', 'Invalid previous spin upgrade inputs.')
  const upgrades = Object.fromEntries(LEGACY_SPIN_IDS.map(id => [LEGACY_UPGRADE_MAP[id], number(old[id])]))
  validateSpinUpgrades(upgrades)
  return { id: number(r.id), startedAt: number(r.startedAt), durationMs: number(r.durationMs), calculationVersion: r.calculationVersion, mainCurrency: choice(r.mainCurrency, CURRENCIES), upgrades: upgrades as SpinUpgrades, landings: list(r.landings, 64, readLanding), pies: readTrace(r.pies), rotations: readTrace(r.rotations), globalMultiplier: readTrace(r.globalMultiplier) }
}
function readEffect(raw: unknown): SlotEffect | null {
  if (raw === null) return null
  const r = object(raw), type = choice(r.type, ['resource', 'add', 'multiply'])
  return type === 'resource' ? { type, currency: choice(r.currency, CURRENCIES), value: decodeAmount(r.value) } : { type, target: choice(r.target, ['main', ...CURRENCIES]), value: decodeAmount(r.value) }
}
function readCosts(raw: unknown): Costs {
  const r = object(raw)
  requireCheck(Object.keys(r).every(id => CURRENCIES.some(c => c === id)), 'UPGRADE_SPENDING', 'Invalid spending currency.')
  return Object.fromEntries(Object.entries(r).map(([id, value]) => [id, decodeAmount(value)]))
}
function readSpending(raw: unknown, legacy = false): UpgradeSpending {
  const r = object(raw), ids = legacy ? LEGACY_V6_IDS : LEGACY_V7_IDS
  requireCheck(Object.keys(r).length === ids.length && ids.every(id => Object.hasOwn(r,id)), 'UPGRADE_SPENDING', 'Missing spending records.')
  return {...Object.fromEntries(UPGRADE_IDS.map(id=>[id,{}])),...Object.fromEntries(LEGACY_V7_IDS.map(id => [LEGACY_UPGRADE_MAP[id], legacy && !LEGACY_V6_IDS.some(old => old === id) ? {} : readCosts(r[id])]))} as UpgradeSpending
}
export function decodeLegacySave(raw: unknown, policy: RulesPolicy = RULES_POLICY): GameState {
  if (record(raw)) {
    if (typeof raw.version === 'number' && raw.version > 7) throw new SaveProblem('SAVE_NEWER', 'This save needs a newer version of the game. It has been left untouched.')
    if (typeof raw.tuning === 'string' && raw.tuning !== TUNING.revision) throw new SaveProblem('CONTENT_VERSION', 'This save uses different development rules. It has been left untouched.')
    for (const name of ['pending', 'last']) {
      const spin = raw[name]
      if (record(spin) && typeof spin.calculationVersion === 'number' && spin.calculationVersion > 6) throw new SaveProblem('SAVE_NEWER', 'This calculation needs a newer version of the game. It has been left untouched.')
    }
  }
  try {
    boundInput(raw)
    const r = object(raw)
    const legacy = r.version === 6
    requireCheck(legacy || r.version === 7, 'SAVE_VERSION', 'This save version is not supported.')
    const revision = number(r.revision)
    requireCheck(Number.isSafeInteger(revision) && revision >= 0 && revision <= Number.MAX_SAFE_INTEGER - (legacy ? 22 : 21), 'MIGRATION_COUNTER', 'The previous save revision cannot advance safely.')
    requireCheck((r.settled === 0) === (r.last === null), 'SPIN_HISTORY', 'Missing previous completed spin.')
    const state: GameState = { numberFormat: r.numberFormat === undefined ? 'standard' : choice(r.numberFormat, NUMBER_FORMATS), notifications: legacy ? freshNotifications() : readNotifications(r.notifications), showNotifications: legacy ? true : boolean(r.showNotifications), automatic: legacy ? false : boolean(r.automatic), hideMaxed: true, version: 29, dragAndDrop:true, confirmWheelReplacement:true, confirmScrapping:true,slotRescueReadyAt:0, muffins:'0',lifetimeMuffins:'0',prestige:freshPrestige(), guiScale:GUI_SCALE.default, wheelScrapUnlocked:false, guide:freshGuide(), playtime:freshPlaytime(0), wheelcha:freshWheelcha(),slotcha: freshSlotcha(), tuning: text(r.tuning), rulesRevision: text(r.rulesRevision), upgradeSpending: readSpending(r.upgradeSpending, legacy), creditedRefunds: legacy && r.creditedRefunds === undefined && r.rulesRevision === 'rules-1' ? {} : readCosts(r.creditedRefunds), revision: revision + (legacy ? 21 : 20),
      pies: decodeAmount(r.pies), rotations: decodeAmount(r.rotations), lifetimePies: decodeAmount(r.lifetimePies), lifetimeRotations: decodeAmount(r.lifetimeRotations), scraps: '0', lifetimeScraps: '0',
      slots: list(r.slots, 256, s => readSlot(s, legacy)), wheels: list(r.wheels, 64, w => readWheel(w, legacy)), inventory: list(r.inventory, 256, text), loadout: readLoadout(r.loadout), upgrades: readUpgrades(r.upgrades, legacy),
      nextSlot: number(r.nextSlot), accepted: number(r.accepted), settled: number(r.settled), pending: readSpin(r.pending), last: readSpin(r.last),
      reducedMotion: boolean(r.reducedMotion), showWheelResults: boolean(r.showWheelResults), diagnostics: list(r.diagnostics, 20, readDiagnostic) }
    state.prestige.earned=legacyFeedEarnings(state)
    const validated=migrateRules(expandLegacyFrames(reconcileCapacity(validateBeforeCapacityUpdate(protectLegacyItems(state),state.rulesRevision))),policy,saveValidation(true).state)
    return saveValidation().state({...emptyInactiveWheels(validated),last:null},validated.rulesRevision)
  } catch (error) { if (error instanceof SaveProblem) throw error; throw new SaveProblem('SAVE_SHAPE', 'The local save contains an invalid snapshot or numeric value.') }
}
