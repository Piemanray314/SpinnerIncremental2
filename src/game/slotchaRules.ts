import {immutable} from '../content/immutable'
import {UPGRADE} from '../content/upgradeIds'
import {ratingEntries,SLOTCHA_TYPES,SLOTCHA_BASES} from '../content/slotcha'
import {decimal,amount} from './numbers'
import type {GlobalUpgrades,UpgradeId} from './types'
import type {WeightedEntry,SlotchaKind} from './slotchaTypes'
export interface SlotchaInputs {qualityMaximum:number;qualityMinimum:number;purityMaximum:number;purityMinimum:number;rngLevel:number;bargainLevel:number;scrapsUnlocked:boolean}
export function slotchaInputs(u:GlobalUpgrades):SlotchaInputs{return {qualityMaximum:5+u[UPGRADE.highQuality],qualityMinimum:1+u[UPGRADE.qualityCheck],purityMaximum:5+u[UPGRADE.pristine],purityMinimum:1+u[UPGRADE.cleansing],rngLevel:u[UPGRADE.rngManipulation],bargainLevel:u[UPGRADE.bargain],scrapsUnlocked:u[UPGRADE.slottingForScraps]>0}}
export const ratingRatio=(level:number)=>decimal(2).minus(decimal('.015').times(level)).toNumber()
export const slotchaRatings=(p:SlotchaInputs,kind:'quality'|'purity')=>ratingEntries(kind==='quality'?p.qualityMaximum:p.purityMaximum,kind==='quality'?p.qualityMinimum:p.purityMinimum,ratingRatio(p.rngLevel))
const SCRAP_TYPES=immutable<WeightedEntry<SlotchaKind>[]>([{value:'pies',weight:4},{value:'rotations',weight:2},{value:'addition',weight:2},{value:'multiplier',weight:2},{value:'scraps',weight:1}])
export const slotchaTypes=(p:Pick<SlotchaInputs,'scrapsUnlocked'>):readonly WeightedEntry<SlotchaKind>[]=>p.scrapsUnlocked?SCRAP_TYPES:SLOTCHA_TYPES
export function ratingUpgradeLimit(u:GlobalUpgrades,id:UpgradeId,maximum:number){return id===UPGRADE.qualityCheck?Math.min(maximum,4+u[UPGRADE.highQuality]):id===UPGRADE.cleansing?Math.min(maximum,4+u[UPGRADE.pristine]):maximum}

export interface MuffinSlotchaInputs extends SlotchaInputs{lemonLevel:number;fairness:boolean;normalPriceIndex:number}
const FAIR_TYPES=immutable([SLOTCHA_TYPES,SCRAP_TYPES].map(entries=>entries.map(e=>({...e,weight:1}))))
export const muffinSlotchaTypes=(p:Pick<MuffinSlotchaInputs,'scrapsUnlocked'|'fairness'>)=>p.fairness?FAIR_TYPES[p.scrapsUnlocked?1:0]:slotchaTypes(p)
const baseTables=new Map<string,readonly WeightedEntry<string>[]>()
export function muffinSlotchaBases(kind:SlotchaKind,level:number){
 const key=kind+':'+level,cached=baseTables.get(key);if(cached)return cached
 const increment=decimal(level).times(kind==='pies'?'.1':kind==='addition'?'.05':kind==='scraps'?'.001':'.01')
 const entries=immutable(SLOTCHA_BASES[kind].map(e=>({...e,value:amount(decimal(e.value).plus(increment))})))
 if(baseTables.size>=128)baseTables.delete(baseTables.keys().next().value!)
 baseTables.set(key,entries);return entries
}

export const currentSlotchaTypes=(u:GlobalUpgrades)=>muffinSlotchaTypes({scrapsUnlocked:u[UPGRADE.slottingForScraps]>0,fairness:u[UPGRADE.fairnessMuffin]>0})
