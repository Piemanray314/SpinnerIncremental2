import type { Playtime } from './playtime'
import type { UpgradeId } from '../content/upgradeIds'
import type { NumberFormat } from '../content/numberFormats'
import type { Amount } from './numbers'
import type { SlotchaState } from './slotchaTypes'
import type { TraceTerm } from './terms'
import type { SlotColor } from '../content/slotColors'

export const SPIN_CURRENCIES = ['pies', 'rotations'] as const
export const CURRENCIES = [...SPIN_CURRENCIES, 'scraps'] as const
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
export interface SlotInstance { id: string; definitionId: string; name: string; level: number; tier: number; baseValue: Amount; quality: number; purity: number; color: SlotColor }
export interface WheelInstance { id: string; definitionId: string; name: string; level: number; quality: number; purity: number; slots: (string | null)[]; angle: number; lastUpgradeCost: Amount; priceRevision: 'wheel-1' | 'wheel-2' | 'wheel-3' }
export interface Loadout { mainWheelId: string; supportWheelIds: string[] }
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
  op: 'value' | 'add' | 'multiply' | 'divide' | 'power'
  label: string; source: string; currency: Currency
  target: 'slot' | 'reward' | 'global' | 'travel'; unit: Currency | 'factor' | 'degrees' | 'count'
  value: Amount; children: Trace[]
}
export interface CriticalResult { chance: number; roll: number; hits: number; calculation: Trace }
export interface Landing {
  positionCount: number; effect: SlotEffect | null; levelRule: SlotDefinition['levelRule']
  wheelId: string; wheelDefinitionId: string; wheelName: string; wheelColor: string; wheelLevel: number
  slotId: string | null; slotDefinitionId: string | null; slotName: string; slotLevel: number; slotTier: number
  slotQuality?: number; slotPurity?: number; wheelQuality?: number; wheelPurity?: number; wheelType?: ItemType
  index: number; from: number; travel: number; to: number
  operation: EffectKind | 'none'; currency: Currency; base: Amount; value: Amount
  calculation: Trace; critical: CriticalResult
}
export interface Spin {
  id: number; startedAt: number; durationMs: number; calculationVersion: 5 | 6 | 7; mainCurrency: Currency
  upgrades: SpinUpgrades; landings: Landing[]; pies: Trace; rotations: Trace; globalMultiplier: Trace
}
export interface Diagnostic { checkId: string; context: string; at: number }
export interface Notifications { inventorySlots: string[]; inventoryWheels: string[]; buildSlots: string[]; buildWheels: string[]; slotcha: boolean }
export type NotificationGroup = Exclude<keyof Notifications, 'slotcha'>
export interface GameState {
  version: 13; tuning: string; rulesRevision: string; revision: number; upgradeSpending: UpgradeSpending; creditedRefunds: Costs
  pies: Amount; rotations: Amount; scraps: Amount; lifetimePies: Amount; lifetimeRotations: Amount; lifetimeScraps: Amount
  guide:{step:number;welcomeDismissed:boolean}; playtime:Playtime
  slots: SlotInstance[]; wheels: WheelInstance[]; inventory: string[]; loadout: Loadout; upgrades: GlobalUpgrades
  slotcha: SlotchaState; nextSlot: number; accepted: number; settled: number; pending: Spin | null; last: Spin | null
  hideMaxed: boolean; reducedMotion: boolean; showWheelResults: boolean; diagnostics: Diagnostic[]
  notifications: Notifications; showNotifications: boolean; automatic: boolean; numberFormat: NumberFormat
}
export type Action =
  | { type:'dismiss-welcome' }
  | { type: 'scrap'; kind: 'slot' | 'wheel'; id: string }
  | { type: 'clear-notifications'; context:'Inventory'|'Build' }
  | { type: 'hide-maxed'; enabled: boolean }
  | { type: 'number-format'; mode: NumberFormat }
  | { type: 'upgrade-slot'; slotId: string; mode?: BuyMode }
  | { type: 'prestige-slot'; slotId: string }
  | { type: 'upgrade-wheel'; wheelId: string; mode?: BuyMode }
  | { type: 'buy-global'; upgradeId: UpgradeId; mode: BuyMode }
  | { type: 'swap'; wheelId: string; position: number; inventorySlotId: string }
  | { type: 'remove-slot'; wheelId: string; position: number }
  | { type: 'reorder'; wheelId: string; direction: -1 | 1 }
  | { type: 'swap-wheel'; activeWheelId: string; selectedWheelId: string }
  | { type: 'remove-wheel'; wheelId: string }
  | { type: 'add-wheel'; wheelId: string }
  | { type: 'reduced-motion'; enabled: boolean }
  | { type: 'wheel-results'; enabled: boolean }
  | { type: 'notifications'; enabled: boolean }
  | { type: 'seen-item'; group: NotificationGroup; id: string }
  | { type: 'seen-slotcha' }
  | { type: 'automatic'; enabled: boolean }
