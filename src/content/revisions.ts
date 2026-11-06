import type { UpgradeId } from '../game/types'

export interface PriceMigration {
  readonly from: string
  readonly to: string
  readonly refundUpgrades: readonly UpgradeId[]
}
export interface RulesPolicy { readonly current: string; readonly migrations: readonly PriceMigration[] }
// No released price change is invented here. Future releases explicitly name
// the changed upgrade IDs and prior/next rules revision before shipping prices.
export const RULES_POLICY: RulesPolicy = Object.freeze({ current: 'rules-2', migrations: Object.freeze([{ from: 'rules-1', to: 'rules-2', refundUpgrades: [] }]) })
