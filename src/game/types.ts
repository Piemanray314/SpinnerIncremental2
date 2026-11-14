import type {SlotchaFilter} from './automationSettings'
import type {WheelchaState,WheelchaStats} from './wheelchaTypes'
import type {PrestigeState} from './muffins'
import type { SpinResultMode } from './spinResults'
import type { GuideDestination } from './guideHints'
import type { Playtime } from './playtime'
import type { UpgradeId } from '../content/upgradeIds'
import type { NumberFormat } from '../content/numberFormats'
import type { Amount } from './numbers'
import type { SlotchaState } from './slotchaTypes'
import type { TraceTerm } from './terms'
import type { SlotColor } from '../content/slotColors'

export const SPIN_CURRENCIES = ['pies', 'rotations','scraps'] as const
export type SpinCurrency = typeof SPIN_CURRENCIES[number]
export const CURRENCIES = [...SPIN_CURRENCIES,'muffins'] as const
export type Currency = typeof CURRENCIES[number]
export type ItemType = 'Resource' | 'Support' | 'Modifier'
export type EffectKind = 'resource' | 'add' | 'multiply' | 'modifier'
export type SlotEffect =
  | Readonly<{ type: 'resource'; currency: Currency; value: Amount }>
  | Readonly<{ type: 'add' | 'multiply'; target: 'main' | Currency; value: Amount }>
  | Readonly<{ type: 'modifier'; value: Amount }>
export type SlotDefinition = Readonly<{
  id: string; name: string; description: string; color: SlotColor; effect: SlotEffect
  traits: readonly string[]; levelRule: 'quality-level' | 'resource-flat' | 'support-percent' | 'none'
}>
export type WheelDefinition = Readonly<{
  id: string; name: string; description: string; color: string; type: ItemType
  baseValue: Amount; maxSlots: number; maxCapacity: number; compatibleTypes: readonly ItemType[]
  roles: readonly ('main' | 'support')[]; defaultCurrency: Currency
}>
export interface SlotInstance { readonly scrapProtected: boolean; id: string; definitionId: string; name: string; level: number; tier: number; baseValue: Amount; quality: number; purity: number; color: SlotColor }
export interface WheelCombo {color:SlotColor|null;count:number}
export interface ComboInputs {unlocked:boolean;strongo:number;congo:number;scaling:number}
export interface ComboResult {previous:WheelCombo;color:SlotColor|null;count:number;calculation:Trace}
export interface WheelInstance {wheelcha?:WheelchaStats;readonly scrapProtected: boolean; combo:WheelCombo; id: string; definitionId: string; name: string; level: number; quality: number; purity: number; slots: (string | null)[]; angle: number; lastUpgradeCost: Amount; priceRevision: 'wheel-1' | 'wheel-2' | 'wheel-3' | 'wheel-4' | 'wheel-5' | 'wheel-6' }
export interface Loadout { mainWheelId: string; supportWheelIds: (string|null)[] }
export { UPGRADE_IDS } from '../content/upgradeIds'
export type { UpgradeId } from '../content/upgradeIds'
export type GlobalUpgrades = Record<UpgradeId, number>
export type UpgradeSpending = Record<UpgradeId, Costs>
export type SpinUpgrades = Pick<GlobalUpgrades, '000000' | '000001' | '000002' | '001003' | '001004' | '001005'>
export type BuyMode = 1 | 10 | 100 | 'max'
export type Costs = Partial<Record<Currency, Amount>>
export type Price = Readonly<Costs> & { readonly free?: true }
export interface PurchaseQuote {
  count: number; costs: Costs; from: number; to: number; capped: boolean; free?: boolean
  unavailable?: 'numeric' | 'configuration'
  problem?: { checkId: string; detail: string }
}
export type Trace = {
  term: TraceTerm
  label: string; source: string; currency: Currency
  target: 'slot' | 'reward' | 'global' | 'travel'; unit: Currency | 'factor' | 'degrees' | 'count'
  value: Amount
} & ({op:'value';children:readonly []}|{op:'add'|'multiply'|'divide'|'power'|'log';children:readonly [Trace,Trace]})
export interface CriticalResult { chance: number; roll: number; hits: number; calculation: Trace }
export interface Landing {
  positionCount: number; effect: SlotEffect | null; levelRule: SlotDefinition['levelRule']
  wheelBaseCriticalChance?:number; wheelId: string; wheelDefinitionId: string; wheelName: string; wheelColor: string; wheelLevel: number
  slotId: string | null; slotDefinitionId: string | null; slotName: string; slotLevel: number; slotTier: number
  slotQuality?: number; slotPurity?: number; wheelQuality?: number; wheelPurity?: number; wheelType?: ItemType
  index: number; from: number; travel: number; to: number
  operation: EffectKind | 'none'; currency: SpinCurrency; base: Amount; value: Amount
  slotColor?:SlotColor|null;combo?:ComboResult
  calculation: Trace; critical: CriticalResult
}
export interface Spin {
  id: number; startedAt: number; durationMs: number; calculationVersion: 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20; feeds?:number; muffins?:[number,number,number]; comboRotations?:boolean; comboUpgrades?:ComboInputs; mainCurrency: SpinCurrency
  upgrades: SpinUpgrades; landings: Landing[]; scraps?:Trace; pies: Trace; rotations: Trace; globalMultiplier: Trace
}
// Current constructors must supply every frozen input; retained readers keep their
// smaller historical records through the capability registry.
export type CurrentLanding=Landing & Required<Pick<Landing,'slotQuality'|'slotPurity'|'wheelQuality'|'wheelPurity'|'wheelType'|'slotColor'|'combo'|'wheelBaseCriticalChance'>>
export type CurrentSpin=Spin & {calculationVersion:20;feeds:number;muffins:[number,number,number];comboRotations:boolean;comboUpgrades:ComboInputs;scraps:Trace;landings:CurrentLanding[]}
export interface Diagnostic { checkId: string; context: string; at: number }
export interface Notifications { inventorySlots: string[]; inventoryWheels: string[]; buildSlots: string[]; buildWheels: string[]; slotcha: boolean }
export type NotificationGroup = Exclude<keyof Notifications, 'slotcha'>
// Main-run balances are separate from permanent currency and account identity.
// A future dimension owns a distinct run, collection, loadout and pending work.
export interface RunWallets {pies:Amount;rotations:Amount;scraps:Amount}
export interface LifetimeTotals {lifetimePies:Amount;lifetimeRotations:Amount;lifetimeScraps:Amount;lifetimeMuffins:Amount}
export interface PlayerPreferences {
 dragAndDrop:boolean
 confirmWheelReplacement:boolean
 guiScale:number
 confirmScrapping:boolean
 spinResultsMode?:SpinResultMode
 hideMaxed:boolean
 reducedMotion:boolean
 showWheelResults:boolean
 showNotifications:boolean
 numberFormat:NumberFormat
}
export interface GuideState {
 step:number
 welcomeDismissed:boolean
 seenTargets?:GuideDestination[]
 seenUpgrades?:Partial<Record<UpgradeId,number>>
 seenQuestStep?:number
 hideHighlights?:boolean
}
export interface GameState extends RunWallets,LifetimeTotals,PlayerPreferences {
 version:32
 tuning:string
 rulesRevision:string
 revision:number
 upgradeSpending:UpgradeSpending
 creditedRefunds:Costs
 muffins:Amount
 prestige:PrestigeState
 guide:GuideState
 playtime:Playtime
 slots:SlotInstance[]
 wheels:WheelInstance[]
 inventory:string[]
 loadout:Loadout
 upgrades:GlobalUpgrades
 wheelcha:WheelchaState
 slotcha:SlotchaState
 nextSlot:number
 accepted:number
 settled:number
 pending:Spin|null
 last:Spin|null
 slotRescueReadyAt:number
 wheelScrapUnlocked:boolean
 diagnostics:Diagnostic[]
 notifications:Notifications
 automatic:boolean
}
export type Action =
    | {type:'drag-and-drop';enabled:boolean}
    | {type:'confirm-scrapping';enabled:boolean}
    | {type:'confirm-wheel-replacement';enabled:boolean}
    | {type:'rescue-slots';now:number}
    | {type:'scrap-equipped';wheelId:string;position:number;slotId:string;confirmedCount?:number}
  | {type:'feed-animation';enabled:boolean}
  | {type:'finish-feed-animation';id:number}
  | {type:'automation-enabled';enabled:boolean}
  | {type:'auto-upgrades';currency:Currency;enabled:boolean}
  | {type:'slotcha-filter';value:SlotchaFilter}
  | {type:'automation';key:'levels'|'prestige'|'slotcha'|'feed'|'feedAt';value:boolean|string;index?:number}
  | { type:'gui-scale'; percent:number }
  | { type:'claim-slotcha-gift' }
  | { type:'rename-item'; kind:'slot'|'wheel'; id:string; name:string }
  | { type:'dismiss-welcome' }
  | { type:'spin-results'; mode:SpinResultMode }
  | { type:'seen-upgrade'; upgradeId:UpgradeId }
  | { type:'seen-quest'; step:number }
  | { type:'hide-quest-highlights'; enabled:boolean }
  | { type:'seen-guide'; targets:readonly GuideDestination[] }
  | { type: 'scrap-filtered'; kind?:'slot'|'wheel'; ids: string[]; confirmedCount?:number }
  | { type: 'scrap'; kind: 'slot' | 'wheel'; id: string; confirmedCount?: number }
  | { type: 'clear-notifications'; context:'Inventory'|'Build' }
  | { type: 'hide-maxed'; enabled: boolean }
  | { type: 'number-format'; mode: NumberFormat }
  | { type: 'upgrade-slot'; slotId: string; mode?: BuyMode }
  | { type: 'prestige-slot'; slotId: string }
  | { type: 'upgrade-wheel'; wheelId: string; mode?: BuyMode }
  | { type: 'buy-global'; upgradeId: UpgradeId; mode: BuyMode }
  | { type: 'swap'; wheelId: string; position: number; inventorySlotId: string }
  | { type: 'remove-slot'; wheelId: string; position: number; slotId?:string }
  | { type:'move-slot'; wheelId:string; position:number; slotId:string; targetWheelId:string; targetPosition:number }
  | { type: 'reorder'; wheelId: string; direction: -1 | 1 }
  | { type: 'swap-wheel'; activeWheelId: string; selectedWheelId: string; confirmedSlots?:(string|null)[] }
  | {type:'remove-all-slots';wheelId:string}
  | { type: 'remove-wheel'; wheelId: string }
  | { type: 'add-wheel'; wheelId: string; position?:number }
  | { type: 'reduced-motion'; enabled: boolean }
  | { type: 'wheel-results'; enabled: boolean }
  | { type: 'notifications'; enabled: boolean }
  | { type: 'seen-item'; group: NotificationGroup; id: string }
  | { type: 'seen-slotcha' }
  | { type: 'automatic'; enabled: boolean }
