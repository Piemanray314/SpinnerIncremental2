import { TUNING } from '../content/tuning'
import { RULES_POLICY } from '../content/revisions'
import type { RulesPolicy } from '../content/revisions'
import { NUMBER_FORMATS } from '../content/numberFormats'
import { SLOT_COLORS } from '../content/slotColors'
import { UPGRADE_IDS } from '../content/upgradeIds'
import { NOTIFICATION_GROUPS } from '../game/notifications'
import type { Notifications, GameState, Costs, UpgradeSpending, SlotInstance, WheelInstance } from '../game/types'
import { CURRENCIES } from '../game/types'
import { boundInput } from './bounds'
import { record, validateSave, validateUpgrades } from './schema'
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

interface StoredSlot { i: string; d: string; n: string; l: number; t: number; c: SlotInstance['color'] }
interface StoredWheel { i: string; d: string; n: string; l: number; s: (string | null)[]; a: number; c: StoredAmount; p: 1 | 2 }
type StoredCosts = Partial<Record<'p' | 'r', StoredAmount>>
export type StoredState = Omit<GameState, 'last' | 'pending' | 'pies' | 'rotations' | 'lifetimePies' | 'lifetimeRotations' | 'slots' | 'wheels' | 'creditedRefunds' | 'upgradeSpending'> & {
  encoding: 1
  pies: StoredAmount; rotations: StoredAmount; lifetimePies: StoredAmount; lifetimeRotations: StoredAmount
  slots: StoredSlot[]; wheels: StoredWheel[]; creditedRefunds: StoredCosts
  upgradeSpending: Record<keyof UpgradeSpending, StoredCosts>; pending: StoredSpin | null
}
function encodeCosts(costs: Costs): StoredCosts { return Object.fromEntries(CURRENCIES.filter(c => costs[c] !== undefined).map(c => [c === 'pies' ? 'p' : 'r', encodeAmount(costs[c]!)])) }
function readCosts(raw: unknown): Costs {
  const r = object(raw)
  requireCheck(Object.keys(r).every(k => k === 'p' || k === 'r'), 'UPGRADE_SPENDING', 'Invalid spending currency.')
  return Object.fromEntries(Object.entries(r).map(([k, value]) => [k === 'p' ? 'pies' : 'rotations', decodeAmount(value)]))
}
function readNotifications(raw: unknown): Notifications {
  const r = object(raw)
  requireCheck(Object.keys(r).length === 5, 'NOTIFICATIONS', 'Invalid notifications.')
  return { ...Object.fromEntries(NOTIFICATION_GROUPS.map(key => [key, list(r[key], key.endsWith('Slots') ? 256 : 64, text)])), slotcha: boolean(r.slotcha) } as Notifications
}
export function encodeSave(input: GameState, policy: RulesPolicy = RULES_POLICY): StoredState {
  boundInput(input)
  const s = validateSave(input, policy.current)
  return { version: 8, encoding: 1, tuning: s.tuning, rulesRevision: s.rulesRevision, revision: s.revision,
    pies: encodeAmount(s.pies), rotations: encodeAmount(s.rotations), lifetimePies: encodeAmount(s.lifetimePies), lifetimeRotations: encodeAmount(s.lifetimeRotations),
    slots: s.slots.map(slot => ({ i: slot.id, d: slot.definitionId, n: slot.name, l: slot.level, t: slot.tier, c: slot.color })),
    wheels: s.wheels.map(w => ({ i: w.id, d: w.definitionId, n: w.name, l: w.level, s: [...w.slots], a: w.angle, c: encodeAmount(w.lastUpgradeCost), p: w.priceRevision === 'wheel-1' ? 1 : 2 })),
    inventory: [...s.inventory], loadout: { mainWheelId: s.loadout.mainWheelId, supportWheelIds: [...s.loadout.supportWheelIds] }, upgrades: { ...s.upgrades },
    upgradeSpending: Object.fromEntries(UPGRADE_IDS.map(id => [id, encodeCosts(s.upgradeSpending[id])])) as StoredState['upgradeSpending'], creditedRefunds: encodeCosts(s.creditedRefunds),
    nextSlot: s.nextSlot, accepted: s.accepted, settled: s.settled, pending: s.pending && encodeSpin(s.pending),
    reducedMotion: s.reducedMotion, showWheelResults: s.showWheelResults, showNotifications: s.showNotifications, automatic: s.automatic, numberFormat: s.numberFormat,
    notifications: { inventorySlots: [...s.notifications.inventorySlots], inventoryWheels: [...s.notifications.inventoryWheels], buildSlots: [...s.notifications.buildSlots], buildWheels: [...s.notifications.buildWheels], slotcha: s.notifications.slotcha },
    diagnostics: s.diagnostics.map(d => ({ checkId: d.checkId, context: d.context, at: d.at })) }
}
export function decodeSave(raw: unknown, policy: RulesPolicy = RULES_POLICY): GameState {
  if (record(raw)) {
    if (typeof raw.version === 'number' && raw.version > 8 || raw.version === 8 && typeof raw.encoding === 'number' && raw.encoding > 1) throw new SaveProblem('SAVE_NEWER', 'This save needs a newer version of the game. It has been left untouched.')
    if (typeof raw.tuning === 'string' && raw.tuning !== TUNING.revision) throw new SaveProblem('CONTENT_VERSION', 'This save uses different development rules. It has been left untouched.')
    if (raw.version === 6 || raw.version === 7) return decodeLegacySave(raw, policy)
  }
  try {
    boundInput(raw)
    const r = object(raw)
    requireCheck(r.version === 8 && r.encoding === 1, 'SAVE_VERSION', 'Unsupported save schema or encoding.')
    validateUpgrades(r.upgrades)
    const spending = object(r.upgradeSpending)
    requireCheck(Object.keys(spending).length === UPGRADE_IDS.length && UPGRADE_IDS.every(id => Object.hasOwn(spending, id)), 'UPGRADE_SPENDING', 'Missing actual spending records.')
    const loadout = object(r.loadout)
    const state: GameState = { version: 8, tuning: text(r.tuning), rulesRevision: text(r.rulesRevision), revision: number(r.revision),
      pies: decodeAmount(r.pies), rotations: decodeAmount(r.rotations), lifetimePies: decodeAmount(r.lifetimePies), lifetimeRotations: decodeAmount(r.lifetimeRotations),
      slots: list(r.slots, 256, rawSlot => { const s = object(rawSlot); return { id: text(s.i), definitionId: text(s.d), name: text(s.n), level: number(s.l), tier: number(s.t), color: choice(s.c, Object.keys(SLOT_COLORS) as SlotInstance['color'][]) } }),
      wheels: list(r.wheels, 64, rawWheel => { const w = object(rawWheel); requireCheck(w.p === 1 || w.p === 2, 'FRAME_SCHEMA', 'Invalid wheel price revision.'); return { id: text(w.i), definitionId: text(w.d), name: text(w.n), level: number(w.l), slots: list(w.s, 10000, id => id === null ? null : text(id)), angle: number(w.a), lastUpgradeCost: decodeAmount(w.c), priceRevision: w.p === 1 ? 'wheel-1' : 'wheel-2' } as WheelInstance }),
      inventory: list(r.inventory, 256, text), loadout: { mainWheelId: text(loadout.mainWheelId), supportWheelIds: list(loadout.supportWheelIds, 63, text) }, upgrades: { ...r.upgrades },
      upgradeSpending: Object.fromEntries(UPGRADE_IDS.map(id => [id, readCosts(spending[id])])) as UpgradeSpending, creditedRefunds: readCosts(r.creditedRefunds),
      nextSlot: number(r.nextSlot), accepted: number(r.accepted), settled: number(r.settled), pending: readSpin(r.pending), last: null,
      reducedMotion: boolean(r.reducedMotion), showWheelResults: boolean(r.showWheelResults), showNotifications: boolean(r.showNotifications), automatic: boolean(r.automatic), numberFormat: choice(r.numberFormat, NUMBER_FORMATS),
      notifications: readNotifications(r.notifications), diagnostics: list(r.diagnostics, 20, rawDiagnostic => { const d = object(rawDiagnostic); return { checkId: text(d.checkId), context: text(d.context), at: number(d.at) } }) }
    return migrateRules(state, policy)
  } catch (error) { if (error instanceof SaveProblem) throw error; throw new SaveProblem('SAVE_SHAPE', 'The local save contains an invalid snapshot or numeric value.') }
}
