import {UPGRADE} from '../content/upgradeIds'
import {ratingEntries,SLOTCHA_TYPES} from '../content/slotcha'
import {decimal} from './numbers'
import type {GlobalUpgrades,UpgradeId} from './types'
import type {WeightedEntry,SlotchaKind} from './slotchaTypes'
export interface SlotchaInputs {qualityMaximum:number;qualityMinimum:number;purityMaximum:number;purityMinimum:number;rngLevel:number;bargainLevel:number;scrapsUnlocked:boolean}
export function slotchaInputs(u:GlobalUpgrades):SlotchaInputs{return {qualityMaximum:5+u[UPGRADE.highQuality],qualityMinimum:1+u[UPGRADE.qualityCheck],purityMaximum:5+u[UPGRADE.pristine],purityMinimum:1+u[UPGRADE.cleansing],rngLevel:u[UPGRADE.rngManipulation],bargainLevel:u[UPGRADE.bargain],scrapsUnlocked:u[UPGRADE.slottingForScraps]>0}}
export const ratingRatio=(level:number)=>decimal(2).minus(decimal('.015').times(level)).toNumber()
export const slotchaRatings=(p:SlotchaInputs,kind:'quality'|'purity')=>ratingEntries(kind==='quality'?p.qualityMaximum:p.purityMaximum,kind==='quality'?p.qualityMinimum:p.purityMinimum,ratingRatio(p.rngLevel))
export const slotchaTypes=(p:Pick<SlotchaInputs,'scrapsUnlocked'>):WeightedEntry<SlotchaKind>[]=>p.scrapsUnlocked?[{value:'pies',weight:4},{value:'rotations',weight:2},{value:'addition',weight:2},{value:'multiplier',weight:2},{value:'scraps',weight:1}]:SLOTCHA_TYPES.map(e=>({...e}))
export function ratingUpgradeLimit(u:GlobalUpgrades,id:UpgradeId,maximum:number){return id===UPGRADE.qualityCheck?Math.min(maximum,4+u[UPGRADE.highQuality]):id===UPGRADE.cleansing?Math.min(maximum,4+u[UPGRADE.pristine]):maximum}
