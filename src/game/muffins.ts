import {freshSlotchaFilter,freshUpgradeAutobuyers} from './automationSettings'
import type {SlotchaFilter} from './automationSettings'
import {MAIN_RUN_LIMITS} from './limits'
import {MUFFIN_IDS} from '../content/muffins'
import {FEED_UNLOCK,monsterUnlocked} from './featureGates'
export {monsterUnlocked} from './featureGates'
import {freshFeedEarnings} from './feedEarnings'
import type {FeedEarnings} from './feedEarnings'
import {advanceGuide} from './guide'
import {UPGRADE} from '../content/upgradeIds'
import type {GameState,GlobalUpgrades,UpgradeId,SpinCurrency,Costs,Currency} from './types'
import {amount,decimal,plus} from './numbers'
import type {Amount} from './numbers'
import {RuleRejection} from './errors'
export interface PrestigeState {
 earned:FeedEarnings;feeds:number; baseline:Record<SpinCurrency,Amount>; passiveMs:number; hideAnimation:boolean
 animation:{id:number;startedAt:number}|null
 automation:{enabled:boolean;levels:boolean[];prestige:boolean[];slotcha:boolean;feed:boolean;feedAt:Amount;slotchaFilter:SlotchaFilter;upgrades:Record<Currency,boolean>}
}
export const freshPrestige=():PrestigeState=>({earned:freshFeedEarnings(),feeds:0,baseline:{pies:'0',rotations:'0',scraps:'0'},passiveMs:0,hideAnimation:false,animation:null,automation:{enabled:true,levels:Array<boolean>(MAIN_RUN_LIMITS.automationPositions).fill(false),prestige:Array<boolean>(MAIN_RUN_LIMITS.automationPositions).fill(false),slotcha:false,feed:false,feedAt:'1',slotchaFilter:freshSlotchaFilter(),upgrades:freshUpgradeAutobuyers()}})
export const muffinIds=()=>MUFFIN_IDS
export function feedGain(state:Pick<GameState,'prestige'>):Amount {
 const earned=(['pies','rotations','scraps'] as const).map(c=>decimal(state.prestige.earned[c]).clamp(1,Infinity))
 const k=earned.reduce((sum,x)=>sum.plus(x.log(10)),decimal(0)).minus(15).div(8)
 if(k.lte(0))return '0'
 const exponent=k.lte(4)?k.times('.5').plus(k.pow(2).times('.15')):decimal('4.4').plus(decimal(170).div(3).times(k.minus(4).div(20).plus(1).pow('.6').minus(1)))
 return amount(decimal(10).pow(exponent).floor().times(muffinGainMultiplier(state.prestige.feeds)))
}
export const feedProblem=(state:GameState,gain?:Amount):string|null=>!monsterUnlocked(state)?'Earn a billion lifetime pies to unlock the Muffin Monster.':state.wheelcha.pending||state.wheelcha.offer?'Finish and claim the Wheelcha result before feeding.':state.pending||state.slotcha.pending?'Finish the current wheel or Slotcha spin before feeding.':state.prestige.animation?'Feeding is already in progress.':decimal(gain??feedGain(state)).lt(1)?'At least 1 muffin is required to feed.':null
export function muffinPrice(id:UpgradeId,x:number):Costs {
 let value:ReturnType<typeof decimal>
 switch(id){
 case UPGRADE.regularMuffin:value=decimal('2.5').pow(x);break
 case UPGRADE.chocolateMuffin:value=decimal(x).plus(1).pow(2);break
 case UPGRADE.appleMuffin:value=decimal(x).plus(1);break
 case UPGRADE.blueberryMuffin:value=decimal(x).pow(2).times(2).plus(2);break
 case UPGRADE.bananaMuffin:value=decimal(5).times(decimal(5).pow(x));break
 case UPGRADE.raisinMuffin:value=decimal(10).times(decimal('1.1').pow(x));break
 case UPGRADE.lemonMuffin:value=decimal('1.15').pow(x);break
 case UPGRADE.fairnessMuffin:value=decimal(100);break
 case UPGRADE.jumboMuffin:value=decimal(100).times(decimal(10).pow(x));break
 default:throw new RuleRejection('Unknown muffin flavor.')
 }
 return {muffins:amount(value.floor())}
}
export const muffinSpinInputs=(u:GlobalUpgrades):[number,number,number]=>[u[UPGRADE.regularMuffin],u[UPGRADE.chocolateMuffin],u[UPGRADE.raisinMuffin]]
export function addPassiveMuffins(state:GameState,elapsed:number):GameState {
 if(state.prestige.feeds<FEED_UNLOCK.passive)return state
 if(elapsed<=0)return state
 const total=state.prestige.passiveMs+Math.max(0,Math.floor(elapsed)),minutes=Math.floor(total/60000)
 const earned=minutes?amount(decimal(feedGain(state)).times(minutes).div(100)):'0'
 return advanceGuide({...state,muffins:plus(state.muffins,earned),lifetimeMuffins:plus(state.lifetimeMuffins,earned),prestige:{...state.prestige,passiveMs:total%60000,earned:{...state.prestige.earned,muffins:plus(state.prestige.earned.muffins,earned)}}})
}

export const feedMultipliers=(feeds:number)=>({pies:amount(decimal(feeds).plus(1).pow(2)),rotations:amount(decimal(feeds).plus(1)),muffins:amount(decimal(feeds).times('.01').plus(1))})

const muffinGainMultiplier=(feeds:number)=>amount(decimal(feeds).times('.01').plus(1))
