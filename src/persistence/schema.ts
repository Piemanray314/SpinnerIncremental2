import type {WheelchaState} from '../game/wheelchaTypes'
import {validateWheelcha} from '../game/wheelcha'
import {SAVE_LIMITS} from '../game/limits'
import {validatePrestige} from './prestigeCodec'
import {assertPendingOwnership} from '../game/consistency'
import {LAST_GUIDE_STEP} from '../content/guide'
import {validGuiScale} from '../content/guiScale'
import { validComboHistory } from '../game/combos'
import { SPIN_RESULT_MODES } from '../game/spinResults'
import { GUIDE_DESTINATIONS, isGuideDestination } from '../game/guideHints'
import { LIFETIME_KEYS } from '../game/currencies'
import { previousUsedCapacity } from './capacityMigration'
import { validateSlotcha } from '../game/slotchaValidation'
import { validItemRating,validWheelRating } from '../game/itemMath'
import { UPGRADE, UPGRADE_IDS } from '../content/upgradeIds'
import { SLOT_DEFINITIONS, WHEEL_DEFINITIONS } from '../content/catalog'
import { TUNING } from '../content/tuning'
import { UPGRADES } from '../content/upgrades'
import { getSlot, getWheel, slotType, usedCapacity, wheelCapacity, wheelDefinition } from '../game/entities'
import { expectedWheelPayment } from '../game/wheelPrices'
import { isNumberFormat } from '../content/numberFormats'
import { SLOT_COLORS } from '../content/slotColors'
import { NOTIFICATION_GROUPS } from '../game/notifications'
import { supportCapacity } from '../game/progression'
import { decimal, isAmount, plus } from '../game/numbers'
import { validateSpinSnapshot } from '../game/snapshots'
import { CalculationError } from '../game/errors'
import { RULES_POLICY } from '../content/revisions'
import { CURRENCIES } from '../game/types'
import type { GameState, GlobalUpgrades, Spin } from '../game/types'
import { requireCheck, SaveProblem } from './errors'
export { SaveProblem } from './errors'

export { record } from './record'
import { record, denseArray } from './record'
const integer = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) >= 0
const angle = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 360
const text = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 128
const unique = (values: unknown[]) => new Set(values).size === values.length
export function validateUpgrades(value: unknown): asserts value is GlobalUpgrades {
  requireCheck(record(value) && Object.keys(value).length === UPGRADES.length && UPGRADES.every(u => integer(value[u.id]) && Number(value[u.id]) <= u.maxLevel), 'UPGRADE_SCHEMA', 'Invalid global upgrade levels.')
  requireCheck(Number(value[UPGRADE.qualityCheck])<=4+Number(value[UPGRADE.highQuality])&&Number(value[UPGRADE.cleansing])<=4+Number(value[UPGRADE.pristine]),'SLOTCHA_RATING_BOUNDS','Rating minimum exceeds its cap.')
  requireCheck(UPGRADES.every(u => !u.requires || value[u.id] === 0 || Number(value[u.requires]) > 0), 'UPGRADE_PREREQUISITE', 'A support upgrade is missing its prerequisite.')
}
export const validateSave=(raw:unknown,expectedRules=RULES_POLICY.current):GameState=>validateState(raw,expectedRules,usedCapacity)
export const validateBeforeCapacityUpdate=(raw:unknown,expectedRules:string):GameState=>validateState(raw,expectedRules,previousUsedCapacity,true,true,validateSavedSpin,true)
export const validateBeforeFrameUpdate=(raw:unknown,expectedRules:string):GameState=>validateState(raw,expectedRules,usedCapacity,true,true,validateSavedSpin,true)
function validateState(raw:unknown,expectedRules:string,capacityAt:typeof usedCapacity,oldFrames=false, copy=true, checkSpin=validateSavedSpin,allowInactiveSlots=false,checkWheelcha=validateWheelcha):GameState {
  requireCheck(record(raw), 'SAVE_SHAPE', 'The local save is not readable.')
  if (typeof raw.version === 'number' && raw.version > 32) throw new SaveProblem('SAVE_NEWER', 'This save needs a newer version of the game. It has been left untouched.')
  requireCheck(raw.version === 32, 'SAVE_VERSION', 'This save version is not supported.')
  requireCheck(typeof raw.confirmWheelReplacement==='boolean','SAVE_SETTINGS','Invalid wheel replacement confirmation preference.')
  requireCheck(typeof raw.dragAndDrop==='boolean','SAVE_SETTINGS','Invalid drag and drop preference.')
  requireCheck(validGuiScale(raw.guiScale),'GUI_SCALE','Invalid GUI scale preference.')
  requireCheck(typeof raw.confirmScrapping==='boolean'&&Number.isSafeInteger(raw.slotRescueReadyAt)&&Number(raw.slotRescueReadyAt)>=0,'SAVE_SETTINGS','Invalid scrap confirmation or rescue cooldown.')
  requireCheck(typeof raw.wheelScrapUnlocked==='boolean','SCRAP_UNLOCK','Invalid wheel-scrap unlock.')
  requireCheck(text(raw.tuning), 'SAVE_SHAPE', 'The local save is missing its content version.')
  requireCheck(raw.tuning === TUNING.revision, 'CONTENT_VERSION', 'This save uses different development rules. It has been left untouched.')
  requireCheck(text(raw.rulesRevision) && raw.rulesRevision === expectedRules, 'CONTENT_VERSION', 'This save uses unsupported rules. It has been left untouched.')
  for (const key of ['revision', 'nextSlot', 'accepted', 'settled'] as const) requireCheck(integer(raw[key]), 'SAVE_COUNTER', 'Invalid ' + key + '.')
  for (const key of ['pies', 'rotations', 'scraps', 'muffins','lifetimeMuffins','lifetimePies', 'lifetimeRotations', 'lifetimeScraps'] as const) requireCheck(isAmount(raw[key]), 'NUMERIC_ENCODING', 'Invalid ' + key + '.')
  requireCheck(typeof raw.hideMaxed === 'boolean' && typeof raw.reducedMotion === 'boolean' && typeof raw.showWheelResults === 'boolean' && typeof raw.showNotifications === 'boolean' && typeof raw.automatic === 'boolean', 'SAVE_SETTINGS', 'Invalid settings.')
  requireCheck(raw.spinResultsMode===undefined||SPIN_RESULT_MODES.some(mode=>mode===raw.spinResultsMode)&&raw.showWheelResults===(raw.spinResultsMode!=='never'),'SAVE_SETTINGS','Invalid spin results mode.')
  requireCheck(isNumberFormat(raw.numberFormat), 'SAVE_SETTINGS', 'Invalid number display preference.')
  requireCheck(record(raw.guide)&&Number.isInteger(raw.guide.step)&&Number(raw.guide.step)>=0&&Number(raw.guide.step)<=LAST_GUIDE_STEP&&typeof raw.guide.welcomeDismissed==='boolean','GUIDE_STATE','Invalid guide state.')
  requireCheck(raw.guide.seenTargets===undefined||Array.isArray(raw.guide.seenTargets)&&raw.guide.seenTargets.length<=GUIDE_DESTINATIONS.length&&raw.guide.seenTargets.every(isGuideDestination)&&new Set(raw.guide.seenTargets).size===raw.guide.seenTargets.length,'GUIDE_STATE','Invalid seen guide destinations.')
  const guideStep=Number(raw.guide.step)
  requireCheck(raw.guide.hideHighlights===undefined||typeof raw.guide.hideHighlights==='boolean','GUIDE_STATE','Invalid quest highlight setting.')
  requireCheck(raw.guide.seenQuestStep===undefined||Number.isInteger(raw.guide.seenQuestStep)&&Number(raw.guide.seenQuestStep)>=0&&Number(raw.guide.seenQuestStep)<=Number(raw.guide.step),'GUIDE_STATE','Invalid seen quest notice.')
  requireCheck(raw.guide.seenUpgrades===undefined||record(raw.guide.seenUpgrades)&&Object.entries(raw.guide.seenUpgrades).every(([id,step])=>UPGRADE_IDS.some(known=>known===id)&&Number.isInteger(step)&&Number(step)>=0&&Number(step)<=guideStep),'GUIDE_STATE','Invalid seen upgrade notices.')
  requireCheck(record(raw.playtime)&&['startedAt','activeMs','totalMs'].every(k=>Number.isSafeInteger((raw.playtime as Record<string,unknown>)[k])&&Number((raw.playtime as Record<string,unknown>)[k])>=0)&&Number(raw.playtime.activeMs)<=Number(raw.playtime.totalMs),'PLAYTIME_STATE','Invalid playtime counters.')
  validatePrestige(raw.prestige,raw)
  validateUpgrades(raw.upgrades)
  requireCheck(!raw.automatic || raw.upgrades[UPGRADE.infiniteEnergyGlitch] > 0, 'AUTOMATIC_UNLOCK', 'Automatic spinning is not unlocked.')
  requireCheck(record(raw.creditedRefunds) && Object.entries(raw.creditedRefunds).every(([c, v]) => CURRENCIES.some(id => id === c) && isAmount(v)), 'REFUND_ACCOUNTING', 'Invalid separately credited refunds.')
  const refunds=raw.creditedRefunds
  const funding = Object.fromEntries(CURRENCIES.map(c=>[c,decimal(plus(raw[LIFETIME_KEYS[c]] as string, refunds[c] as string ?? '0'))])) as Record<(typeof CURRENCIES)[number],ReturnType<typeof decimal>>
  requireCheck(record(raw.upgradeSpending) && Object.keys(raw.upgradeSpending).length === UPGRADES.length, 'UPGRADE_SPENDING', 'Missing actual upgrade spending records.')
  for (const u of UPGRADES) {
    const paid = raw.upgradeSpending[u.id]
    requireCheck(record(paid) && Object.entries(paid).every(([c, v]) => CURRENCIES.some(id => id === c) && isAmount(v)), 'UPGRADE_SPENDING', 'Invalid actual upgrade spending.')
    requireCheck(raw.upgrades[u.id] !== 0 || Object.values(paid).every(v => v === '0'), 'UPGRADE_SPENDING', 'Unpurchased upgrades cannot retain spending.')
    for (const c of CURRENCIES) requireCheck(decimal(paid[c] as string ?? '0').lte(funding[c]), 'UPGRADE_SPENDING', 'Upgrade spending exceeds earned and returned funds.')
  }
  requireCheck(Array.isArray(raw.slots) && raw.slots.length <= 256, 'SLOT_COUNT', 'Invalid slot inventory.')
  for (const slot of raw.slots) {
    requireCheck(record(slot)&&typeof slot.scrapProtected==='boolean','ITEM_PROTECTION','Invalid slot scrap-protection metadata.')
    requireCheck(record(slot) && validItemRating(slot.quality) && validItemRating(slot.purity), 'ITEM_QUALITY_PURITY', 'Slot quality/purity must be integers from 1 to 20. This inconsistency does not prove cheating.')
    requireCheck(record(slot) && typeof slot.id === 'string' && /^s[1-9]\d{0,5}$/.test(slot.id) && text(slot.name) && text(slot.definitionId) && Object.hasOwn(SLOT_DEFINITIONS, slot.definitionId) && isAmount(slot.baseValue) && decimal(slot.baseValue).gt(0) && typeof slot.color === 'string' && Object.hasOwn(SLOT_COLORS, slot.color) && integer(slot.level) && slot.level >= 1 && integer(slot.tier) && slot.tier >= 1 && Number.isSafeInteger(slot.tier * TUNING.levelsPerTier) && slot.level <= slot.tier * TUNING.levelsPerTier, 'SLOT_SCHEMA', 'Invalid owned slot.')
  }
  requireCheck(Array.isArray(raw.wheels) && raw.wheels.length >= 1 && raw.wheels.length <= 64, 'FRAME_COUNT', 'Invalid wheel inventory.')
  for (const wheel of raw.wheels) {
    requireCheck(record(wheel)&&typeof wheel.scrapProtected==='boolean','ITEM_PROTECTION','Invalid wheel scrap-protection metadata.')
    requireCheck(record(wheel) && (wheel.wheelcha?validWheelRating:validItemRating)(wheel.quality) && (wheel.wheelcha?validWheelRating:validItemRating)(wheel.purity), 'ITEM_QUALITY_PURITY', 'Invalid wheel quality/purity. This inconsistency does not prove cheating.')
    requireCheck(record(wheel) && text(wheel.id) && text(wheel.name) && text(wheel.definitionId) && Object.hasOwn(WHEEL_DEFINITIONS, wheel.definitionId) && denseArray(wheel.slots) && wheel.slots.every(id => id === null || text(id)) && integer(wheel.level) && wheel.level >= 0 && ['wheel-1', 'wheel-2', 'wheel-3', 'wheel-4', 'wheel-5', 'wheel-6'].includes(String(wheel.priceRevision)) && isAmount(wheel.lastUpgradeCost) && angle(wheel.angle), 'FRAME_SCHEMA', 'Invalid wheel frame.')
    if(wheel.wheelcha!==undefined)requireCheck(record(wheel.wheelcha)&&wheel.definitionId==='add-frame'&&typeof wheel.wheelcha.color==='string'&&Object.hasOwn(SLOT_COLORS,wheel.wheelcha.color)&&integer(wheel.wheelcha.baseCapacity)&&wheel.wheelcha.baseCapacity>=4&&integer(wheel.wheelcha.baseCriticalChance)&&wheel.wheelcha.baseCriticalChance<=900&&wheel.wheelcha.baseCriticalChance%10===0&&wheel.slots.length>=3&&wheel.slots.length<=10,'FRAME_SCHEMA','Invalid acquired wheel stats.')
    const positions = wheel.wheelcha?wheel.slots.length:oldFrames && wheel.definitionId !== 'pie-frame' ? 1 : WHEEL_DEFINITIONS[wheel.definitionId].maxSlots
    requireCheck(wheel.slots.length === positions, 'FRAME_SCHEMA', 'Invalid wheel frame: ' + wheel.id + ' has ' + wheel.slots.length + ' positions; expected ' + positions + '.')
  }
  requireCheck(raw.wheels.every(w=>validComboHistory(w.combo)),'COMBO_HISTORY','Invalid owned wheel combo history.')
  requireCheck(Array.isArray(raw.inventory) && raw.inventory.length <= 256 && raw.inventory.every(text), 'INVENTORY_SCHEMA', 'Invalid inventory references.')
  requireCheck(record(raw.loadout) && text(raw.loadout.mainWheelId) && Array.isArray(raw.loadout.supportWheelIds) && raw.loadout.supportWheelIds.length <= SAVE_LIMITS.wheels-1 && denseArray(raw.loadout.supportWheelIds)&&raw.loadout.supportWheelIds.every(id=>id===null||text(id)), 'LOADOUT_SCHEMA', 'Invalid active wheels.')
  requireCheck(Array.isArray(raw.diagnostics) && raw.diagnostics.length <= 20, 'DIAGNOSTIC_SCHEMA', 'Invalid local diagnostics.')
  for (const d of raw.diagnostics) requireCheck(record(d) && text(d.checkId) && text(d.context) && typeof d.at === 'number' && Number.isFinite(d.at) && d.at >= 0, 'DIAGNOSTIC_SCHEMA', 'Invalid local diagnostic.')
  try { validateSlotcha(raw.slotcha as GameState['slotcha']) } catch (error) { throw new SaveProblem('SLOTCHA_SNAPSHOT', error instanceof Error ? error.message : 'Invalid slot roll.') }
  const state = (copy ? structuredClone(raw) : raw) as unknown as GameState
  try{checkWheelcha(state.wheelcha)}catch{throw new SaveProblem('WHEELCHA_SNAPSHOT','Invalid accepted wheel roll.')}
  requireCheck(state.wheelcha.accepted===0||state.prestige.feeds>=8,'WHEELCHA_UNLOCK','Wheelcha is not unlocked.')
  requireCheck(state.wheels.length+Number(!!(state.wheelcha.pending||state.wheelcha.offer))<=64,'FRAME_COUNT','Missing reserved wheel capacity.')

  requireCheck(!state.slotcha.instant||state.prestige.feeds>=3,'SLOTCHA_INSTANT','Instant Roll requires three feeds.')
  requireCheck(state.slotcha.freeUsed<=1+state.upgrades[UPGRADE.bananaMuffin],'SLOTCHA_FREE_COUNT','Free Slotcha usage exceeds its allowance.')
  requireCheck(!state.slotcha.giftGranted || state.upgrades[UPGRADE.spinningForSlots] > 0, 'SLOTCHA_UNLOCK', 'Slotcha gift is not unlocked.')
  requireCheck(state.slotcha.accepted === 0 || state.upgrades[UPGRADE.spinningForSlots] > 0, 'SLOTCHA_UNLOCK', 'Slotcha is not unlocked.')
  requireCheck(state.slots.length + Number(!!(state.slotcha.pending || state.slotcha.offer)) <= 256 && state.nextSlot + Number(!!(state.slotcha.pending || state.slotcha.offer)) <= 999999, 'SLOT_COUNT', 'Missing reserved slot capacity.')
  requireCheck(CURRENCIES.every(currency=>decimal(state[currency]).lte(funding[currency])), 'BALANCE_LIFETIME', 'Balances and earned/returned funding disagree.')
  requireCheck(unique(state.slots.map(s => s.id)), 'OWNERSHIP_DUPLICATE', 'Duplicate owned slot IDs.')
  requireCheck(unique(state.wheels.map(w => w.id)), 'WHEEL_IDENTITY', 'Duplicate owned wheel IDs.')
  requireCheck(state.nextSlot > Math.max(0, ...state.slots.map(s => Number(s.id.slice(1)))) && state.nextSlot <= 999999, 'SLOT_SEQUENCE', 'Invalid slot ID sequence.')
  const slotIds = new Set(state.slots.map(slot=>slot.id)), wheelIds = new Set(state.wheels.map(wheel=>wheel.id))
  const owned = [...slotIds], assigned = [...state.inventory, ...state.wheels.flatMap(w => w.slots.filter(id => id !== null))]
  requireCheck(unique(assigned) && assigned.length === owned.length && assigned.every(id => slotIds.has(id)), 'OWNERSHIP_ASSIGNMENT', 'Slots must be in exactly one position or in inventory.')
  requireCheck(record(state.notifications) && Object.keys(state.notifications).length === 5 && typeof state.notifications.slotcha === 'boolean' && (!state.notifications.slotcha || state.upgrades[UPGRADE.spinningForSlots] > 0), 'NOTIFICATIONS', 'Invalid notification state.')
  for (const group of NOTIFICATION_GROUPS) {
    const ids = state.notifications[group], ownedIds = group.endsWith('Slots') ? slotIds : wheelIds
    requireCheck(Array.isArray(ids) && unique(ids) && ids.every(id => ownedIds.has(id)), 'NOTIFICATIONS', 'Invalid unread item references.')
  }
  const equipped = [state.loadout.mainWheelId, ...state.loadout.supportWheelIds].filter((id):id is string=>id!==null)
  const equippedIds=new Set(equipped)
  requireCheck(unique(equipped) && equipped.every(id => wheelIds.has(id)), 'WHEEL_ORDER', 'Invalid wheel loadout.')
  requireCheck(state.loadout.supportWheelIds.length <= supportCapacity(state.upgrades), 'SUPPORT_CAPACITY', 'The active support count exceeds unlocked support positions.')
  requireCheck(wheelDefinition(getWheel(state, state.loadout.mainWheelId)).roles.includes('main') && state.loadout.supportWheelIds.every(id => id===null||wheelDefinition(getWheel(state, id)).roles.includes('support')), 'WHEEL_ROLE', 'A frame does not support this active role.')
  requireCheck(allowInactiveSlots||state.wheels.every(w=>equippedIds.has(w.id)||w.slots.every(id=>id===null)),'INACTIVE_WHEEL_SLOTS','Unequipped wheels cannot retain mounted slots.')
  for (const wheel of state.wheels) {
    const frame = wheelDefinition(wheel)
    requireCheck(wheel.slots.every(id => id === null || frame.compatibleTypes.includes(slotType(getSlot(state, id)))), 'SLOT_COMPATIBILITY', 'A slot does not fit its wheel.')
    requireCheck(capacityAt(state, wheel) <= (oldFrames?(wheel.definitionId==='pie-frame'?4:1):wheelCapacity(wheel,state)), 'WHEEL_CAPACITY', 'A wheel exceeds its capacity.')
    let validLevel = false
    try { validLevel = wheel.lastUpgradeCost === expectedWheelPayment(wheel) && decimal(wheel.lastUpgradeCost).lte(state.lifetimeRotations) } catch { /* bounded numeric range */ }
    requireCheck(validLevel, 'WHEEL_LEVEL_COST', 'A purchased wheel level disagrees with its cost or lifetime rotations. This local inconsistency does not prove cheating.')
  }
  requireCheck(state.wheels.every(w=>equippedIds.has(w.id)||w.combo.color===null&&w.combo.count===0),'COMBO_HISTORY','Inactive wheels cannot retain combos.')
  requireCheck(state.upgrades[UPGRADE.comboGamer]>0||state.wheels.every(w=>w.combo.color===null&&w.combo.count===0),'COMBO_UNLOCK','Color combos are not unlocked.')
  requireCheck(raw.pending === null || record(raw.pending), 'SPIN_SHAPE', 'Invalid in-flight spin.')
  requireCheck(raw.last === null || record(raw.last), 'SPIN_SHAPE', 'Invalid historical spin.')
  requireCheck(state.accepted === state.settled + (state.pending ? 1 : 0), 'SPIN_SEQUENCE', 'Spin counters disagree.')
  requireCheck(state.last === null || state.settled > 0, 'SPIN_HISTORY', 'Invalid completed spin.')
  if(state.pending && state.pending.calculationVersion>=8){
    requireCheck(state.pending.landings.every(l=>{const h=state.wheels.find(w=>w.id===l.wheelId)?.combo;return !h||l.combo?.previous.color===h.color&&l.combo?.previous.count===h.count}),'COMBO_HISTORY','Accepted combo history disagrees with its owned checkpoint.')
  }
  if (state.pending) { try { assertPendingOwnership(state) } catch { throw new SaveProblem('PENDING_OWNERSHIP', 'Accepted wheel and slot identities disagree with the equipped build.') } checkSpin(state.pending); requireCheck(state.pending.id === state.accepted, 'SPIN_SEQUENCE', 'Pending spin ID disagrees.') }
  if (state.last) { checkSpin(state.last); requireCheck(state.last.id === state.settled, 'SPIN_SEQUENCE', 'Completed spin ID disagrees.') }
  return state
}
function validateSavedSpin(spin: Spin) {
  if (typeof spin.calculationVersion === 'number' && spin.calculationVersion > 20) throw new SaveProblem('SAVE_NEWER', 'This calculation needs a newer version of the game. It has been left untouched.')
  try { validateSpinSnapshot(spin) } catch (error) {
    if (error instanceof CalculationError) throw new SaveProblem(error.checkId, error.message)
    throw new SaveProblem('SPIN_SCHEMA', 'The saved calculation is malformed.')
  }
}

// A codec scope owns freshly constructed snapshots; no cache survives a call or
// certifies a later mutable GameState. Public validateSave still returns a copy.
export function saveValidation(allowInactiveSlots=false) {
  const wheels=new WeakSet<WheelchaState>()
  const wheelcha=(value:WheelchaState)=>{if(!wheels.has(value)){validateWheelcha(value);wheels.add(value)}}
  const checked = new WeakSet<Spin>()
  const spin = (value: Spin) => { if (!checked.has(value)) { validateSavedSpin(value); checked.add(value) } }
  return { spin, wheelcha, state: (raw: unknown, rules = RULES_POLICY.current) => validateState(raw, rules, usedCapacity, false, false, spin,allowInactiveSlots,wheelcha) }
}
