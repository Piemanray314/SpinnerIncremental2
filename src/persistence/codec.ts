import {freshWheelcha} from '../game/wheelchaTypes'
import {encodeWheelcha,readWheelcha} from './wheelchaCodec'
import {emptyInactiveWheels} from '../game/wheelContents'
import {wheelPaymentCode} from '../game/wheelPayments'
import {legacyFeedEarnings} from '../game/feedEarnings'
import {UPGRADE} from '../content/upgradeIds'
import {advanceGuide} from '../game/guide'
import {encodePrestige,readPrestige} from './prestigeCodec'
import {freshPrestige} from '../game/muffins'
import { currentUpgradeCatalog, readUpgradeCatalog, reconcileUpgradeCatalog } from './upgradeCatalog'
import { readSourceItems } from './sourceItems'
import { maxPlayFormat, maxOfferFormat, sourceFormat } from './sourceFormats'
import { extendGuide } from './guideTransition'
import { GUI_SCALE } from '../content/guiScale'
import { protectLegacyItems } from './itemProtection'
import { expandLegacyFrames } from './frameTransition'
import { SPIN_RESULT_MODES } from '../game/spinResults'
import { encodeGuide, readGuide } from './guideCodec'
import { freshGuide } from '../game/guide'
import { freshPlaytime } from '../game/playtime'
import { reconcileCapacity } from './capacityMigration'
import { freshSlotcha } from '../game/slotchaTypes'
import { encodeSlotcha, readSlotcha } from './slotchaCodec'
import type { StoredSlotcha } from './slotchaCodec'
import { TUNING } from '../content/tuning'
import { RULES_POLICY } from '../content/revisions'
import type { RulesPolicy } from '../content/revisions'
import { NUMBER_FORMATS } from '../content/numberFormats'
import { UPGRADE_IDS } from '../content/upgradeIds'
import { NOTIFICATION_GROUPS } from '../game/notifications'
import type {
  UpgradeId,
  Notifications,
  GameState,
  Costs,
  Currency,
  UpgradeSpending,
  SlotInstance,
  WheelInstance,
} from '../game/types'
import { CURRENCIES } from '../game/types'
import { boundInput } from './bounds'
import {
  record,
  saveValidation,
  validateUpgrades,
  validateBeforeCapacityUpdate,
  validateBeforeFrameUpdate,
} from './schema'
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
interface StoredSlot {
  z: boolean
  i: string
  d: string
  n: string
  l: number
  t: number
  q: number
  p: number
  b: StoredAmount
  c: SlotInstance['color']
}
interface StoredWheel {
  x?:[string,number,number]
  z: boolean
  i: string
  d: string
  n: string
  l: number
  s: (string | null)[]
  a: number
  c: StoredAmount
  p: 1 | 2 | 3 | 4 | 5 | 6
  h: [WheelInstance['combo']['color'], number]
  q: number
  u: number
}
// Permanent currency wire meanings; adding a currency requires an explicit mapping.
const COST_CURRENCIES = { p: 'pies', r: 'rotations', s: 'scraps',m:'muffins' } as const
const CURRENCY_CODES = { pies: 'p', rotations: 'r', scraps: 's',muffins:'m' } as const satisfies Readonly<
  Record<Currency, keyof typeof COST_CURRENCIES>
>
type StoredCosts = Partial<Record<keyof typeof COST_CURRENCIES, StoredAmount>>
export type StoredState = Omit<
  GameState,
  | 'muffins' | 'lifetimeMuffins' | 'prestige'
  | 'last'
  | 'pending'
  | 'pies'
  | 'rotations'
  | 'lifetimePies'
  | 'lifetimeRotations'
  | 'scraps'
  | 'lifetimeScraps'
  | 'slots'
  | 'wheels'
  | 'creditedRefunds'
  | 'upgradeSpending'
  | 'wheelcha' | 'slotcha'
> & {
  muffins:StoredAmount; lifetimeMuffins:StoredAmount; prestige:ReturnType<typeof encodePrestige>
  encoding: 1
  upgradeCatalog: UpgradeId[]
  wheelcha:ReturnType<typeof encodeWheelcha>
  slotcha: StoredSlotcha
  pies: StoredAmount
  rotations: StoredAmount
  lifetimePies: StoredAmount
  lifetimeRotations: StoredAmount
  scraps: StoredAmount
  lifetimeScraps: StoredAmount
  slots: StoredSlot[]
  wheels: StoredWheel[]
  creditedRefunds: StoredCosts
  upgradeSpending: Record<keyof UpgradeSpending, StoredCosts>
  pending: StoredSpin | null
}
function encodeCosts(costs: Costs): StoredCosts {
  return Object.fromEntries(
    CURRENCIES.filter((c) => costs[c] !== undefined).map((c) => [
      CURRENCY_CODES[c],
      encodeAmount(costs[c]!),
    ]),
  )
}
function readCosts(raw: unknown, allowScraps: boolean,allowMuffins=false): Costs {
  const r = object(raw)
  requireCheck(
    Object.keys(r).every((k) => Object.hasOwn(COST_CURRENCIES, k) && (allowScraps || k !== 's') && (allowMuffins||k!=='m')),
    'UPGRADE_SPENDING',
    'Invalid spending currency.',
  )
  return Object.fromEntries(
    Object.entries(r).map(([k, value]) => [
      COST_CURRENCIES[k as keyof typeof COST_CURRENCIES],
      decodeAmount(value),
    ]),
  )
}
function readNotifications(raw: unknown): Notifications {
  const r = object(raw)
  requireCheck(Object.keys(r).length === 5, 'NOTIFICATIONS', 'Invalid notifications.')
  return {
    ...Object.fromEntries(
      NOTIFICATION_GROUPS.map((key) => [key, list(r[key], key.endsWith('Slots') ? 256 : 64, text)]),
    ),
    slotcha: boolean(r.slotcha),
  } as Notifications
}
export function encodeSave(input: GameState, policy: RulesPolicy = RULES_POLICY): StoredState {
  boundInput(input)
  const validation=saveValidation(),s = validation.state(input, policy.current)
  return {
    version: 32,
    muffins:encodeAmount(s.muffins),lifetimeMuffins:encodeAmount(s.lifetimeMuffins),prestige:encodePrestige(s.prestige),
    dragAndDrop:s.dragAndDrop,
    confirmWheelReplacement:s.confirmWheelReplacement,
    guiScale: s.guiScale,
    wheelScrapUnlocked: s.wheelScrapUnlocked,
    confirmScrapping:s.confirmScrapping,slotRescueReadyAt:s.slotRescueReadyAt,
    ...(s.spinResultsMode === undefined ? {} : { spinResultsMode: s.spinResultsMode }),
    guide: encodeGuide(s.guide),
    playtime: { ...s.playtime },
    wheelcha:encodeWheelcha(s.wheelcha,validation.wheelcha),
    slotcha: encodeSlotcha(s.slotcha),
    encoding: 1,
    upgradeCatalog: currentUpgradeCatalog(),
    tuning: s.tuning,
    rulesRevision: s.rulesRevision,
    revision: s.revision,
    pies: encodeAmount(s.pies),
    rotations: encodeAmount(s.rotations),
    lifetimePies: encodeAmount(s.lifetimePies),
    lifetimeRotations: encodeAmount(s.lifetimeRotations),
    scraps: encodeAmount(s.scraps),
    lifetimeScraps: encodeAmount(s.lifetimeScraps),
    slots: s.slots.map((slot) => ({
      z: slot.scrapProtected,
      i: slot.id,
      d: slot.definitionId,
      n: slot.name,
      l: slot.level,
      t: slot.tier,
      q: slot.quality,
      p: slot.purity,
      b: encodeAmount(slot.baseValue),
      c: slot.color,
    })),
    wheels: s.wheels.map((w) => ({
      ...(w.wheelcha?{x:[w.wheelcha.color,w.wheelcha.baseCapacity,w.wheelcha.baseCriticalChance] as [string,number,number]}:{}),
      z: w.scrapProtected,
      i: w.id,
      d: w.definitionId,
      n: w.name,
      l: w.level,
      s: [...w.slots],
      a: w.angle,
      c: encodeAmount(w.lastUpgradeCost),
      p: wheelPaymentCode(w.priceRevision),
      h: [w.combo.color, w.combo.count],
      q: w.quality,
      u: w.purity,
    })),
    inventory: [...s.inventory],
    loadout: {
      mainWheelId: s.loadout.mainWheelId,
      supportWheelIds: [...s.loadout.supportWheelIds],
    },
    upgrades: { ...s.upgrades },
    upgradeSpending: Object.fromEntries(
      UPGRADE_IDS.map((id) => [id, encodeCosts(s.upgradeSpending[id])]),
    ) as StoredState['upgradeSpending'],
    creditedRefunds: encodeCosts(s.creditedRefunds),
    nextSlot: s.nextSlot,
    accepted: s.accepted,
    settled: s.settled,
    pending: s.pending && encodeSpin(s.pending),
    hideMaxed: s.hideMaxed,
    reducedMotion: s.reducedMotion,
    showWheelResults: s.showWheelResults,
    showNotifications: s.showNotifications,
    automatic: s.automatic,
    numberFormat: s.numberFormat,
    notifications: {
      inventorySlots: [...s.notifications.inventorySlots],
      inventoryWheels: [...s.notifications.inventoryWheels],
      buildSlots: [...s.notifications.buildSlots],
      buildWheels: [...s.notifications.buildWheels],
      slotcha: s.notifications.slotcha,
    },
    diagnostics: s.diagnostics.map((d) => ({ checkId: d.checkId, context: d.context, at: d.at })),
  }
}
// Gameplay/transfer entry point: pre-guide snapshots are archived, never resumed.
export function decodeSave(raw: unknown, policy: RulesPolicy = RULES_POLICY): GameState {
  if (record(raw) && typeof raw.version === 'number' && raw.version < 13) {
    decodeArchivedSave(raw, policy)
    throw new SaveProblem(
      'SAVE_RESET_REQUIRED',
      'This snapshot predates the owner-approved guide reset. Original records were preserved.',
    )
  }
  return decodeArchivedSave(raw, policy)
}
// Bounded legacy structural inspection for retained archives/cloud replacement.
export function decodeArchivedSave(raw: unknown, policy: RulesPolicy = RULES_POLICY): GameState {
  if (record(raw)) {
    if (
      record(raw.slotcha) &&
      record(raw.slotcha.offer) &&
      typeof raw.slotcha.offer.v === 'number' &&
      raw.slotcha.offer.v > maxOfferFormat(Number(raw.version))
    )
      throw new SaveProblem(
        'SAVE_NEWER',
        'This unclaimed result needs a newer version of the game. Original records were preserved.',
      )
    if (typeof raw.encoding === 'number' && raw.encoding > 1)
      throw new SaveProblem(
        'SAVE_NEWER',
        'This save encoding needs a newer version of the game. Original records were preserved.',
      )
    if (record(raw.pending)) {
      const format = raw.pending.v ?? raw.pending.calculationVersion
      if (typeof format === 'number' && format > maxPlayFormat(Number(raw.version)))
        throw new SaveProblem(
          'SAVE_NEWER',
          'This calculation needs a newer version of the game. Original records were preserved.',
        )
    }
    if (typeof raw.version === 'number' && raw.version > 32)
      throw new SaveProblem(
        'SAVE_NEWER',
        'This save needs a newer version of the game. It has been left untouched.',
      )
    if (typeof raw.tuning === 'string' && raw.tuning !== TUNING.revision)
      throw new SaveProblem(
        'CONTENT_VERSION',
        'This save uses different development rules. It has been left untouched.',
      )
    if (raw.version === 6 || raw.version === 7) return decodeLegacySave(raw, policy)
  }
  try {
    boundInput(raw)
    const r = object(raw)
    const source = sourceFormat(r.version)
    requireCheck(source.version>=28||r.wheelcha===undefined,'SAVE_NEWER','This wheel roll requires a newer save schema.')
    const {
      legacy,
      previous,
      capacityUpdate,
      currencyUpdate,
      oldState,
      beforeCombos,
      beforeProtection,
      steps,
    } = source
    requireCheck(r.encoding === 1, 'SAVE_VERSION', 'Unsupported save schema or encoding.')
    if (
      record(r.pending) &&
      typeof r.pending.v === 'number' &&
      r.pending.v > maxPlayFormat(source.version)
    )
      throw new SaveProblem(
        'SAVE_NEWER',
        'This calculation needs a newer version of the game. It has been left untouched.',
      )
    if (legacy && record(r.pending) && typeof r.pending.v === 'number' && r.pending.v > 6)
      throw new SaveProblem(
        'SPIN_SCHEMA',
        'Schema 8 cannot contain a newer calculation interpretation.',
      )
    if (
      !previous &&
      record(r.slotcha) &&
      record(r.slotcha.pending) &&
      typeof r.slotcha.pending.v === 'number' &&
      r.slotcha.pending.v > source.slotchaFormat
    )
      throw new SaveProblem(
        'SAVE_NEWER',
        'This slot roll needs a newer version of the game. It has been left untouched.',
      )
    const sourceIds = source.upgradeIds ?? readUpgradeCatalog(r.upgradeCatalog)
    const catalog = reconcileUpgradeCatalog(sourceIds, r.upgrades, r.upgradeSpending, raw => readCosts(raw, !currencyUpdate,source.version>=23))
    const normalizedUpgrades = catalog.upgrades
    validateUpgrades(normalizedUpgrades)
    // Old schema migrations already advance once; same-schema catalog additions do too.
    const catalogStep = source.version === 32 && catalog.expanded ? 1 : 0
    const loadout = object(r.loadout)
    requireCheck(
      Number.isSafeInteger(r.revision) &&
        Number(r.revision) >= 0 &&
        Number(r.revision) <= Number.MAX_SAFE_INTEGER - steps - catalogStep,
      'MIGRATION_COUNTER',
      'The save revision cannot advance safely.',
    )
    const validation = saveValidation(source.version<26)
    const playtime = oldState ? null : object(r.playtime)
    const state: GameState = {
      version: 32,
      dragAndDrop:source.version<26?true:boolean(r.dragAndDrop),
      confirmWheelReplacement:source.version<27?true:boolean(r.confirmWheelReplacement),
      confirmScrapping:source.version<25?true:boolean(r.confirmScrapping),slotRescueReadyAt:source.version<25?0:number(r.slotRescueReadyAt),
      muffins:source.version<23?'0':decodeAmount(r.muffins),lifetimeMuffins:source.version<23?'0':decodeAmount(r.lifetimeMuffins),prestige:source.version<23?freshPrestige():readPrestige(r.prestige,source.version<24,source.version>=30,source.version>=31,source.version>=32),
      guiScale: source.version < 18 ? GUI_SCALE.default : number(r.guiScale),
      wheelScrapUnlocked: source.version < 17 ? false : boolean(r.wheelScrapUnlocked),
      ...(oldState || r.spinResultsMode === undefined
        ? {}
        : { spinResultsMode: choice(r.spinResultsMode, SPIN_RESULT_MODES) }),
      guide: oldState ? freshGuide() : readGuide(r.guide, source.version, catalog.ids),
      playtime: oldState
        ? freshPlaytime(0)
        : {
            startedAt: number(playtime!.startedAt),
            activeMs: number(playtime!.activeMs),
            totalMs: number(playtime!.totalMs),
          },
      wheelcha:source.version<28?freshWheelcha():readWheelcha(r.wheelcha,source.version<29?1:2,validation.wheelcha),
      slotcha: previous ? freshSlotcha() : readSlotcha(r.slotcha, source.version >= 16,source.version>=23,source.version>=24,source.version>=30),
      tuning: text(r.tuning),
      rulesRevision: text(r.rulesRevision),
      revision: number(r.revision) + steps + catalogStep,
      pies: decodeAmount(r.pies),
      rotations: decodeAmount(r.rotations),
      lifetimePies: decodeAmount(r.lifetimePies),
      lifetimeRotations: decodeAmount(r.lifetimeRotations),
      scraps: currencyUpdate ? '0' : decodeAmount(r.scraps),
      lifetimeScraps: currencyUpdate ? '0' : decodeAmount(r.lifetimeScraps),
      ...readSourceItems(r, source),
      inventory: list(r.inventory, 256, text),
      loadout: {
        mainWheelId: text(loadout.mainWheelId),
        supportWheelIds: list(loadout.supportWheelIds, 63, id=>source.version>=27&&id===null?null:text(id)),
      },
      upgrades: normalizedUpgrades,
      upgradeSpending: catalog.upgradeSpending,
      creditedRefunds: readCosts(r.creditedRefunds, !currencyUpdate,source.version>=23),
      nextSlot: number(r.nextSlot),
      accepted: number(r.accepted),
      settled: number(r.settled),
      pending: readSpin(r.pending, validation.spin),
      last: null,
      hideMaxed: legacy ? true : boolean(r.hideMaxed),
      reducedMotion: boolean(r.reducedMotion),
      showWheelResults: boolean(r.showWheelResults),
      showNotifications: boolean(r.showNotifications),
      automatic: boolean(r.automatic),
      numberFormat: choice(r.numberFormat, NUMBER_FORMATS),
      notifications: readNotifications(r.notifications),
      diagnostics: list(r.diagnostics, 20, (rawDiagnostic) => {
        const d = object(rawDiagnostic)
        return { checkId: text(d.checkId), context: text(d.context), at: number(d.at) }
      }),
    }
    if(source.version<24){state.prestige.earned=legacyFeedEarnings(state);if(state.prestige.feeds>0)state.upgrades[UPGRADE.spinningForSlots]=1}
    if (source.version < 17 && state.wheels.length >= 4) state.wheelScrapUnlocked = true
    let current = beforeProtection ? protectLegacyItems(state) : state
    if (beforeCombos) {
      current = capacityUpdate
        ? reconcileCapacity(validateBeforeCapacityUpdate(current, current.rulesRevision))
        : validateBeforeFrameUpdate(current, current.rulesRevision)
      current = expandLegacyFrames(current)
    }
    const sourceValidated = migrateRules(current, policy, validation.state)
    const validated=source.version<26?saveValidation().state(emptyInactiveWheels(sourceValidated),sourceValidated.rulesRevision):sourceValidated
    const extended=source.version<19?extendGuide(validated):validated
    if(source.version<23&&extended.guide.step===12){
      const updated={...extended,guide:{...extended.guide}}
      if(updated.guide.seenQuestStep===12)delete updated.guide.seenQuestStep
      return advanceGuide(updated)
    }
    return extended
  } catch (error) {
    if (error instanceof SaveProblem) throw error
    throw new SaveProblem(
      'SAVE_SHAPE',
      'The local save contains an invalid snapshot or numeric value.',
    )
  }
}
