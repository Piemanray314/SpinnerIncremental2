import {immutable} from './immutable'
import { UPGRADE } from './upgradeIds'
import type { UpgradeId } from '../game/types'

export interface PriceMigration {
  readonly from: string
  readonly to: string
  readonly refundUpgrades: readonly UpgradeId[]
  readonly retainUpgrades?: readonly UpgradeId[]
}
export interface RulesPolicy { readonly current: string; readonly migrations: readonly PriceMigration[] }
// Rules-3 retained the old Scrap unlock. Rules-4 retains all five repriced
// unlock/rating upgrades and their actual payments; neither grants a refund.
export const RULES_POLICY: RulesPolicy = Object.freeze({ current: 'rules-4', migrations: Object.freeze([{ from: 'rules-1', to: 'rules-2', refundUpgrades: [] }, {from:'rules-2',to:'rules-3',refundUpgrades:[],retainUpgrades:[UPGRADE.slottingForScraps]},{from:'rules-3',to:'rules-4',refundUpgrades:[],retainUpgrades:[UPGRADE.highQuality,UPGRADE.pristine,UPGRADE.qualityCheck,UPGRADE.cleansing,UPGRADE.slottingForScraps]}]) })

immutable(RULES_POLICY)
