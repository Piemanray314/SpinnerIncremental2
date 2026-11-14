import {automateUpgrades} from './upgradeAutomation'
import {FEED_RETAINED_UPGRADES} from './feedRetention'
import {STARTER} from '../content/catalog'
import {freshRun} from './runState'
import {SAVE_LIMITS} from './limits'
import {FEED_UNLOCK} from './featureGates'
import {canPrestigeSlot} from './costs'
import {freshFeedEarnings} from './feedEarnings'
import {automateSlotchaOffer} from './slotchaAutomation'
import {acceptSlotcha} from './slotcha'
import {slotPurchaseBatch} from './slotPurchases'
import {feedGain,feedProblem} from './muffins'
import {advanceGuide} from './guide'
import {upgradeCost} from './costs'
import {UPGRADES} from '../content/upgrades'
import {UPGRADE} from '../content/upgradeIds'
import {SUPPORT_GRANTS} from '../content/catalog'
import {createSlot,createWheel} from './entities'
import {grantSlotchaGift} from './slotchaGift'
import {amount,decimal,plus} from './numbers'
import {nextRevision} from './revision'
import {RuleRejection} from './errors'
import type {GameState} from './types'
// Reset only the current feed layer. Permanent layers are copied explicitly.
export function feedProgress(state:GameState,now:number,random:()=>number,automatic=false):GameState{
 return feedProgressWithGain(state,now,random,automatic,feedGain(state))
}
function feedProgressWithGain(state:GameState,now:number,random:()=>number,automatic:boolean,gain:string):GameState{
 const problem=feedProblem(state,gain);if(problem)throw new RuleRejection(problem)
 if(!Number.isSafeInteger(now)||now<0||state.prestige.feeds>=Number.MAX_SAFE_INTEGER-1)throw new RuleRejection('Cannot feed safely.')
 const feeds=state.prestige.feeds+1
 const required=STARTER.slots.length+(feeds>=FEED_UNLOCK.supports?2:0)+4
 if(state.nextSlot+required>SAVE_LIMITS.nextSlot)throw new RuleRejection('The slot ID limit has been reached.')
 const next:GameState={...state,...freshRun({slotStart:state.nextSlot,wheelSuffix:'-feed'+feeds}),muffins:plus(state.muffins,gain),lifetimeMuffins:plus(state.lifetimeMuffins,gain),revision:nextRevision(state.revision),prestige:{...state.prestige,earned:{...freshFeedEarnings(),muffins:gain},feeds,baseline:{pies:state.lifetimePies,rotations:state.lifetimeRotations,scraps:state.lifetimeScraps},animation:!automatic&&(feeds===1||!state.prestige.hideAnimation)?{id:feeds,startedAt:now}:null},guide:{...state.guide,step:Math.max(13,state.guide.step)}}
 for(const id of FEED_RETAINED_UPGRADES){next.upgrades[id]=state.upgrades[id];next.upgradeSpending[id]={...state.upgradeSpending[id]}}
 next.upgrades[UPGRADE.spinningForSlots]=1;next.upgradeSpending[UPGRADE.spinningForSlots]={...state.upgradeSpending[UPGRADE.spinningForSlots]}
 if(feeds>=FEED_UNLOCK.keepAutospin)next.upgrades[UPGRADE.infiniteEnergyGlitch]=state.upgrades[UPGRADE.infiniteEnergyGlitch]

 if(feeds>=FEED_UNLOCK.starterUpgrades)Object.assign(next.upgrades,starterUpgradeLevels())
 if(feeds>=FEED_UNLOCK.automation){next.upgrades[UPGRADE.autospinInterval]=Math.max(next.upgrades[UPGRADE.autospinInterval],state.upgrades[UPGRADE.autospinInterval]);next.upgradeSpending[UPGRADE.autospinInterval]={...state.upgradeSpending[UPGRADE.autospinInterval]}}
 if(feeds>=FEED_UNLOCK.supports){next.upgrades[UPGRADE.anotherOne]=1;next.upgrades[UPGRADE.multipliers]=1}
 for(const [id,kind] of [[UPGRADE.anotherOne,'addition'],[UPGRADE.multipliers,'multiplication']] as const){
  if(!next.upgrades[id])continue
  const recipe=SUPPORT_GRANTS[kind],slot=createSlot('s'+next.nextSlot++,recipe.slotDefinitionId),wheel=createWheel(recipe.wheelId+'-feed'+feeds,recipe.wheelDefinitionId)
  wheel.slots[0]=slot.id;next.slots.push(slot);next.wheels.push(wheel);next.loadout.supportWheelIds.push(wheel.id)
 }
 const seed=(c:'pies'|'rotations'|'scraps',value:string)=>{next[c]=value;next.prestige.earned[c]=value;const key=c==='pies'?'lifetimePies':c==='rotations'?'lifetimeRotations':'lifetimeScraps';next[key]=plus(next[key],value)}
 seed('pies',feeds>=FEED_UNLOCK.seedCurrencies?'1000000':'0');seed('rotations',feeds>=FEED_UNLOCK.seedCurrencies?'10000':'0');seed('scraps',amount(next.upgrades[UPGRADE.appleMuffin]))
 if(next.upgrades[UPGRADE.spinningForSlots])grantSlotchaGift(next,random)
 next.automatic=state.automatic&&next.upgrades[UPGRADE.infiniteEnergyGlitch]>0
 return advanceGuide(next)
}
// Every call is one loaded-second batch; missed seconds are never replayed.
export function autoBuy(state:GameState,now:number,random:()=>number,devLocal=false):GameState{
 if(!state.prestige.automation.enabled||state.prestige.feeds<FEED_UNLOCK.automation||state.prestige.animation)return state
 const a=state.prestige.automation
 const gain=a.feed?feedGain(state):null
 if(gain!==null&&!feedProblem(state,gain)&&decimal(gain).gte(a.feedAt))return feedProgressWithGain(state,now,random,true,gain)
 if(!a.slotcha&&!a.levels.some(Boolean)&&!a.prestige.some(Boolean)&&!Object.values(a.upgrades).some(Boolean))return state
 const batch=slotPurchaseBatch(state)
 const attempt=(action:Parameters<typeof batch.purchase>[0])=>{try{batch.purchase(action)}catch(e){if(!(e instanceof RuleRejection))throw e}}
 const ids=[state.loadout.mainWheelId,...state.loadout.supportWheelIds]
 const wheels=new Map(state.wheels.map(wheel=>[wheel.id,wheel]))
 ids.forEach((id,i)=>{if(id===null||!a.prestige[i]&&!a.levels[i])return;for(const slotId of wheels.get(id)!.slots){if(!slotId)continue;if(a.prestige[i]&&canPrestigeSlot(batch.slot(slotId)))attempt({type:'prestige-slot',slotId});if(a.levels[i])attempt({type:'upgrade-slot',slotId,mode:'max'})}})
 let next=batch.finish()
 if(Object.values(a.upgrades).some(Boolean))next=automateUpgrades(next,random)
 if(a.slotcha){try{if(next.slotcha.offer)next=automateSlotchaOffer(next,now,random);else if(!next.slotcha.pending)next=acceptSlotcha(next,now,random,{devLocal})}catch(e){if(!(e instanceof RuleRejection))throw e}}
 return next===state?state:{...next,revision:nextRevision(state.revision)}
}

let starterLevels:Partial<GameState['upgrades']>|undefined
function starterUpgradeLevels(){
 if(starterLevels)return starterLevels
 const levels:Partial<GameState['upgrades']>={}
 for(const upgrade of UPGRADES){if(upgrade.category==='Muffins')continue;for(let level=0;level<upgrade.maxLevel;level++){const cost=upgradeCost(upgrade,level);if(cost.scraps!==undefined||cost.muffins!==undefined||decimal(cost.pies??'0').gt('1e9')||decimal(cost.rotations??'0').gt(10000))break;levels[upgrade.id]=level+1}}
 starterLevels=Object.freeze(levels);return starterLevels
}
