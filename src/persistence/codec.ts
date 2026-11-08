import {extendGuide} from './guideTransition'
import {GUI_SCALE} from '../content/guiScale'
import { protectLegacyItems } from './itemProtection'
import { freshCombo } from '../game/combos'
import { expandLegacyFrames } from './frameTransition'
import { SPIN_RESULT_MODES } from '../game/spinResults'
import { encodeGuide,readGuide } from './guideCodec'
import { freshGuide } from '../game/guide'
import { freshPlaytime } from '../game/playtime'
import { reconcileCapacity } from './capacityMigration'
import { legacySlotBase } from './legacyItemBase'
import { freshSlotcha } from '../game/slotchaTypes'
import { encodeSlotcha, readSlotcha } from './slotchaCodec'
import type { StoredSlotcha } from './slotchaCodec'
import { freshUpgrades } from '../content/upgrades'
import { TUNING } from '../content/tuning'
import { RULES_POLICY } from '../content/revisions'
import type { RulesPolicy } from '../content/revisions'
import { NUMBER_FORMATS } from '../content/numberFormats'
import { SLOT_COLORS } from '../content/slotColors'
import { UPGRADE_IDS,V13_UPGRADE_IDS,V14_UPGRADE_IDS } from '../content/upgradeIds'
import { NOTIFICATION_GROUPS } from '../game/notifications'
import type { Notifications, GameState, Costs, Currency, UpgradeSpending, SlotInstance, WheelInstance } from '../game/types'
import { CURRENCIES } from '../game/types'
import { boundInput } from './bounds'
import { record, validateSave, validateUpgrades, validateBeforeCapacityUpdate,validateBeforeFrameUpdate } from './schema'
import { requireCheck, SaveProblem } from './errors'
import { migrateRules } from './rulesMigration'
import { decodeLegacySave } from './legacyV7'
import { boolean, choice, list, number, object, text } from './fields'
import { decodeAmount, encodeAmount } from './amountCodec'
import type { StoredAmount } from './amountCodec'
import { encodeSpin, readSpin } from './pendingCodec'
import type { StoredSpin } from './pendingCodec'
export { encodeAmount, decodeAmount } from './amountCodec'
export type { StoredAmount } from './amountCodec'

interface StoredSlot { z:boolean; i: string; d: string; n: string; l: number; t: number; q: number; p: number; b: StoredAmount; c: SlotInstance['color'] }
interface StoredWheel { z:boolean; i: string; d: string; n: string; l: number; s: (string | null)[]; a: number; c: StoredAmount; p: 1 | 2 | 3 | 4 | 5; h:[WheelInstance['combo']['color'],number]; q: number; u: number }
// Permanent currency wire meanings; adding a currency requires an explicit mapping.
const COST_CURRENCIES = { p:'pies', r:'rotations', s:'scraps' } as const
const CURRENCY_CODES = { pies:'p', rotations:'r', scraps:'s' } as const satisfies Readonly<Record<Currency,keyof typeof COST_CURRENCIES>>
type StoredCosts = Partial<Record<keyof typeof COST_CURRENCIES, StoredAmount>>
export type StoredState = Omit<GameState, 'last' | 'pending' | 'pies' | 'rotations' | 'lifetimePies' | 'lifetimeRotations' | 'scraps' | 'lifetimeScraps' | 'slots' | 'wheels' | 'creditedRefunds' | 'upgradeSpending' | 'slotcha'> & {
  encoding: 1
  slotcha: StoredSlotcha
  pies: StoredAmount; rotations: StoredAmount; lifetimePies: StoredAmount; lifetimeRotations: StoredAmount; scraps: StoredAmount; lifetimeScraps: StoredAmount
  slots: StoredSlot[]; wheels: StoredWheel[]; creditedRefunds: StoredCosts
  upgradeSpending: Record<keyof UpgradeSpending, StoredCosts>; pending: StoredSpin | null
}
function encodeCosts(costs: Costs): StoredCosts { return Object.fromEntries(CURRENCIES.filter(c => costs[c] !== undefined).map(c => [CURRENCY_CODES[c], encodeAmount(costs[c]!)])) }
function readCosts(raw: unknown, allowScraps: boolean): Costs {
  const r = object(raw)
  requireCheck(Object.keys(r).every(k => Object.hasOwn(COST_CURRENCIES,k) && (allowScraps || k!=='s')), 'UPGRADE_SPENDING', 'Invalid spending currency.')
  return Object.fromEntries(Object.entries(r).map(([k, value]) => [COST_CURRENCIES[k as keyof typeof COST_CURRENCIES], decodeAmount(value)]))
}
function readNotifications(raw: unknown): Notifications {
  const r = object(raw)
  requireCheck(Object.keys(r).length === 5, 'NOTIFICATIONS', 'Invalid notifications.')
  return { ...Object.fromEntries(NOTIFICATION_GROUPS.map(key => [key, list(r[key], key.endsWith('Slots') ? 256 : 64, text)])), slotcha: boolean(r.slotcha) } as Notifications
}
export function encodeSave(input: GameState, policy: RulesPolicy = RULES_POLICY): StoredState {
  boundInput(input)
  const s = validateSave(input, policy.current)
  return { version: 19, guiScale:s.guiScale, wheelScrapUnlocked:s.wheelScrapUnlocked, ...(s.spinResultsMode===undefined?{}:{spinResultsMode:s.spinResultsMode}), guide:encodeGuide(s.guide), playtime:{...s.playtime}, slotcha: encodeSlotcha(s.slotcha), encoding: 1, tuning: s.tuning, rulesRevision: s.rulesRevision, revision: s.revision,
    pies: encodeAmount(s.pies), rotations: encodeAmount(s.rotations), lifetimePies: encodeAmount(s.lifetimePies), lifetimeRotations: encodeAmount(s.lifetimeRotations), scraps: encodeAmount(s.scraps), lifetimeScraps: encodeAmount(s.lifetimeScraps),
    slots: s.slots.map(slot => ({ z:slot.scrapProtected, i: slot.id, d: slot.definitionId, n: slot.name, l: slot.level, t: slot.tier, q: slot.quality, p: slot.purity, b: encodeAmount(slot.baseValue), c: slot.color })),
    wheels: s.wheels.map(w => ({ z:w.scrapProtected, i: w.id, d: w.definitionId, n: w.name, l: w.level, s: [...w.slots], a: w.angle, c: encodeAmount(w.lastUpgradeCost), p: w.priceRevision === 'wheel-1' ? 1 : w.priceRevision === 'wheel-2' ? 2 : w.priceRevision==='wheel-3'?3:w.priceRevision==='wheel-4'?4:5, h:[w.combo.color,w.combo.count], q: w.quality, u: w.purity })),
    inventory: [...s.inventory], loadout: { mainWheelId: s.loadout.mainWheelId, supportWheelIds: [...s.loadout.supportWheelIds] }, upgrades: { ...s.upgrades },
    upgradeSpending: Object.fromEntries(UPGRADE_IDS.map(id => [id, encodeCosts(s.upgradeSpending[id])])) as StoredState['upgradeSpending'], creditedRefunds: encodeCosts(s.creditedRefunds),
    nextSlot: s.nextSlot, accepted: s.accepted, settled: s.settled, pending: s.pending && encodeSpin(s.pending),
    hideMaxed: s.hideMaxed, reducedMotion: s.reducedMotion, showWheelResults: s.showWheelResults, showNotifications: s.showNotifications, automatic: s.automatic, numberFormat: s.numberFormat,
    notifications: { inventorySlots: [...s.notifications.inventorySlots], inventoryWheels: [...s.notifications.inventoryWheels], buildSlots: [...s.notifications.buildSlots], buildWheels: [...s.notifications.buildWheels], slotcha: s.notifications.slotcha },
    diagnostics: s.diagnostics.map(d => ({ checkId: d.checkId, context: d.context, at: d.at })) }
}
// Gameplay/transfer entry point: pre-guide snapshots are archived, never resumed.
export function decodeSave(raw:unknown,policy:RulesPolicy=RULES_POLICY):GameState {
  if(record(raw)&&typeof raw.version==='number'&&raw.version<13){decodeArchivedSave(raw,policy);throw new SaveProblem('SAVE_RESET_REQUIRED','This snapshot predates the owner-approved guide reset. Original records were preserved.')}
  return decodeArchivedSave(raw,policy)
}
// Bounded legacy structural inspection for retained archives/cloud replacement.
export function decodeArchivedSave(raw: unknown, policy: RulesPolicy = RULES_POLICY): GameState {
  if (record(raw)) {
    if(record(raw.slotcha)&&record(raw.slotcha.offer)&&typeof raw.slotcha.offer.v==='number'&&raw.slotcha.offer.v>4)throw new SaveProblem('SAVE_NEWER','This unclaimed result needs a newer version of the game. Original records were preserved.')
    if(typeof raw.encoding==='number'&&raw.encoding>1)throw new SaveProblem('SAVE_NEWER','This save encoding needs a newer version of the game. Original records were preserved.')
    if(record(raw.pending)){const format=raw.pending.v??raw.pending.calculationVersion;if(typeof format==='number'&&format>(Number(raw.version)<=8?6:Number(raw.version)<=13?7:Number(raw.version)===14?8:Number(raw.version)<=16?10:Number(raw.version)<=17?11:Number(raw.version)<=18?12:13))throw new SaveProblem('SAVE_NEWER','This calculation needs a newer version of the game. Original records were preserved.')}
    if (typeof raw.version === 'number' && raw.version > 19 || (raw.version === 8 || raw.version === 9 || raw.version === 10 || raw.version === 11 || raw.version === 12 || raw.version === 13 || (raw.version===14 || raw.version===15 || raw.version===16 || raw.version===17 || raw.version===18 || raw.version===19)) && typeof raw.encoding === 'number' && raw.encoding > 1) throw new SaveProblem('SAVE_NEWER', 'This save needs a newer version of the game. It has been left untouched.')
    if (typeof raw.tuning === 'string' && raw.tuning !== TUNING.revision) throw new SaveProblem('CONTENT_VERSION', 'This save uses different development rules. It has been left untouched.')
    if (raw.version === 6 || raw.version === 7) return decodeLegacySave(raw, policy)
  }
  try {
    boundInput(raw)
    const r = object(raw)
    const legacy = r.version === 8, previous = legacy || r.version === 9
    const capacityUpdate=previous || r.version===10
    const currencyUpdate=capacityUpdate || r.version===11
    const oldState=currencyUpdate || r.version===12
    const beforeCombos=oldState||r.version===13
    const beforeProtection=beforeCombos || r.version===14
    const steps = Number(r.version) < 19 ? 19 - Number(r.version) : 0
    requireCheck((beforeProtection || r.version === 15 || r.version === 16 || r.version === 17 || r.version === 18 || r.version === 19) && r.encoding === 1, 'SAVE_VERSION', 'Unsupported save schema or encoding.')
    if (record(r.pending) && typeof r.pending.v === 'number' && r.pending.v > (beforeCombos?7:beforeProtection?8:Number(r.version)<=16?10:Number(r.version)<=17?11:Number(r.version)<=18?12:13)) throw new SaveProblem('SAVE_NEWER', 'This calculation needs a newer version of the game. It has been left untouched.')
    if (legacy && record(r.pending) && typeof r.pending.v === 'number' && r.pending.v > 6) throw new SaveProblem('SPIN_SCHEMA', 'Schema 8 cannot contain a newer calculation interpretation.')
    if (!previous && record(r.slotcha) && record(r.slotcha.pending) && typeof r.slotcha.pending.v === 'number' && r.slotcha.pending.v > (r.version===10?1:(r.version===16||r.version===17||r.version===18||r.version===19)?4:(r.version===13||r.version===14||r.version===15)?3:2)) throw new SaveProblem('SAVE_NEWER', 'This slot roll needs a newer version of the game. It has been left untouched.')
    const sourceIds=beforeCombos?V13_UPGRADE_IDS:beforeProtection?V14_UPGRADE_IDS:UPGRADE_IDS,sourceUpgrades=object(r.upgrades)
    requireCheck(Object.keys(sourceUpgrades).length===sourceIds.length&&sourceIds.every(id=>Object.hasOwn(sourceUpgrades,id)),'UPGRADE_SCHEMA','Invalid source upgrade records.')
    const normalizedUpgrades={...freshUpgrades(),...sourceUpgrades}
    validateUpgrades(normalizedUpgrades)
    const spending = object(r.upgradeSpending)
    requireCheck(Object.keys(spending).length === sourceIds.length && sourceIds.every(id => Object.hasOwn(spending, id)), 'UPGRADE_SPENDING', 'Missing actual spending records.')
    const loadout = object(r.loadout)
    requireCheck(Number.isSafeInteger(r.revision) && Number(r.revision) >= 0 && Number(r.revision) <= Number.MAX_SAFE_INTEGER - steps, 'MIGRATION_COUNTER', 'The save revision cannot advance safely.')
    const state: GameState = { version: 19, guiScale:Number(r.version)<18?GUI_SCALE.default:number(r.guiScale), wheelScrapUnlocked:Number(r.version)<17?false:boolean(r.wheelScrapUnlocked), ...(oldState||r.spinResultsMode===undefined?{}:{spinResultsMode:choice(r.spinResultsMode,SPIN_RESULT_MODES)}), guide:oldState?freshGuide():readGuide(r.guide,Number(r.version)),playtime:oldState?freshPlaytime(0):{startedAt:number(object(r.playtime).startedAt),activeMs:number(object(r.playtime).activeMs),totalMs:number(object(r.playtime).totalMs)}, slotcha: previous ? freshSlotcha() : readSlotcha(r.slotcha, Number(r.version) >= 16), tuning: text(r.tuning), rulesRevision: text(r.rulesRevision), revision: number(r.revision) + steps,
      pies: decodeAmount(r.pies), rotations: decodeAmount(r.rotations), lifetimePies: decodeAmount(r.lifetimePies), lifetimeRotations: decodeAmount(r.lifetimeRotations), scraps: currencyUpdate ? '0' : decodeAmount(r.scraps), lifetimeScraps: currencyUpdate ? '0' : decodeAmount(r.lifetimeScraps),
      slots: list(r.slots, 256, rawSlot => { const s = object(rawSlot); return { scrapProtected:beforeProtection?false:boolean(s.z), id: text(s.i), definitionId: text(s.d), name: text(s.n), level: number(s.l), tier: number(s.t), baseValue: previous ? legacySlotBase(text(s.d)) : decodeAmount(s.b), quality: legacy ? 1 : number(s.q), purity: legacy ? 1 : number(s.p), color: choice(s.c, Object.keys(SLOT_COLORS) as SlotInstance['color'][]) } }),
      wheels: list(r.wheels, 64, rawWheel => { const w = object(rawWheel);if(typeof w.p==='number'&&(w.p>5||beforeProtection&&w.p>4))throw new SaveProblem('SAVE_NEWER','This wheel payment needs a newer version of the game. Original records were preserved.');requireCheck(w.p === 1 || w.p === 2 || !legacy && w.p === 3 || !beforeCombos && w.p===4 || !beforeProtection && w.p===5, 'FRAME_SCHEMA', 'Invalid wheel price revision.'); const h=beforeCombos?null:list(w.h,2,x=>x);requireCheck(!h||h.length===2,'COMBO_HISTORY','Invalid owned wheel combo tuple.');return { scrapProtected:beforeProtection?false:boolean(w.z), combo:h?{color:h[0]===null?null:choice(h[0],Object.keys(SLOT_COLORS) as SlotInstance['color'][]),count:number(h[1])}:freshCombo(), id: text(w.i), definitionId: text(w.d), name: text(w.n), level: number(w.l), slots: list(w.s, 10000, id => id === null ? null : text(id)), angle: number(w.a), lastUpgradeCost: decodeAmount(w.c), priceRevision: w.p === 1 ? 'wheel-1' : w.p === 2 ? 'wheel-2' : w.p===3?'wheel-3':w.p===4?'wheel-4':'wheel-5', quality: legacy ? 1 : number(w.q), purity: legacy ? 1 : number(w.u) } as WheelInstance }),
      inventory: list(r.inventory, 256, text), loadout: { mainWheelId: text(loadout.mainWheelId), supportWheelIds: list(loadout.supportWheelIds, 63, text) }, upgrades: normalizedUpgrades,
      upgradeSpending: Object.fromEntries(UPGRADE_IDS.map(id => [id, !sourceIds.some(old=>old===id)?{}:readCosts(spending[id],!currencyUpdate)])) as UpgradeSpending, creditedRefunds: readCosts(r.creditedRefunds,!currencyUpdate),
      nextSlot: number(r.nextSlot), accepted: number(r.accepted), settled: number(r.settled), pending: readSpin(r.pending), last: null,
      hideMaxed: legacy ? true : boolean(r.hideMaxed), reducedMotion: boolean(r.reducedMotion), showWheelResults: boolean(r.showWheelResults), showNotifications: boolean(r.showNotifications), automatic: boolean(r.automatic), numberFormat: choice(r.numberFormat, NUMBER_FORMATS),
      notifications: readNotifications(r.notifications), diagnostics: list(r.diagnostics, 20, rawDiagnostic => { const d = object(rawDiagnostic); return { checkId: text(d.checkId), context: text(d.context), at: number(d.at) } }) }
    if(Number(r.version)<17&&state.wheels.length>=4)state.wheelScrapUnlocked=true
    let current=beforeProtection?protectLegacyItems(state):state
    if(beforeCombos){current=capacityUpdate?reconcileCapacity(validateBeforeCapacityUpdate(current,current.rulesRevision)):validateBeforeFrameUpdate(current,current.rulesRevision);current=expandLegacyFrames(current)}
    const validated=migrateRules(current, policy)
    return Number(r.version)<19?extendGuide(validated):validated
  } catch (error) { if (error instanceof SaveProblem) throw error; throw new SaveProblem('SAVE_SHAPE', 'The local save contains an invalid snapshot or numeric value.') }
}
