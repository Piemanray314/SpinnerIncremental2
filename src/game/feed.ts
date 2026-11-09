import {freshFeedEarnings} from './feedEarnings'
import {claimSlotcha} from './slotchaChoice'
import {acceptSlotcha} from './slotcha'
import {freshState,transact} from './engine'
import {feedGain,feedProblem,muffinIds} from './muffins'
import {advanceGuide} from './guide'
import {globalCost} from './costs'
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
 const problem=feedProblem(state);if(problem)throw new RuleRejection(problem)
 if(!Number.isSafeInteger(now)||now<0||state.prestige.feeds>=Number.MAX_SAFE_INTEGER-1)throw new RuleRejection('Cannot feed safely.')
 const gain=feedGain(state),fresh=freshState(now),feeds=state.prestige.feeds+1
 const next:GameState={...state,pies:fresh.pies,rotations:fresh.rotations,scraps:fresh.scraps,slots:fresh.slots,wheels:fresh.wheels,inventory:fresh.inventory,loadout:fresh.loadout,upgrades:fresh.upgrades,upgradeSpending:fresh.upgradeSpending,slotcha:fresh.slotcha,notifications:fresh.notifications,automatic:false,pending:null,last:null,accepted:state.accepted,settled:state.settled,nextSlot:state.nextSlot,muffins:plus(state.muffins,gain),lifetimeMuffins:plus(state.lifetimeMuffins,gain),revision:nextRevision(state.revision),prestige:{...structuredClone(state.prestige),earned:{...freshFeedEarnings(),muffins:gain},feeds,baseline:{pies:state.lifetimePies,rotations:state.lifetimeRotations,scraps:state.lifetimeScraps},animation:!automatic&&(feeds===1||!state.prestige.hideAnimation)?{id:feeds,startedAt:now}:null},guide:{...state.guide,step:Math.max(13,state.guide.step)}}
 const remap=new Map(next.slots.map(s=>[s.id,'s'+next.nextSlot++]))
 next.slots=next.slots.map(s=>({...s,id:remap.get(s.id)!}));next.inventory=next.inventory.map(id=>remap.get(id)!)
 const mainId=next.loadout.mainWheelId+'-feed'+feeds
 next.wheels=next.wheels.map(w=>({...w,id:mainId,slots:w.slots.map(id=>id===null?null:remap.get(id)!)}));next.loadout={mainWheelId:mainId,supportWheelIds:[]}
 for(const id of muffinIds()){next.upgrades[id]=state.upgrades[id];next.upgradeSpending[id]=structuredClone(state.upgradeSpending[id])}
 next.upgrades[UPGRADE.spinningForSlots]=1;next.upgradeSpending[UPGRADE.spinningForSlots]=structuredClone(state.upgradeSpending[UPGRADE.spinningForSlots])
 if(feeds>=2)next.upgrades[UPGRADE.infiniteEnergyGlitch]=state.upgrades[UPGRADE.infiniteEnergyGlitch]
 if(feeds>=6){
  for(const u of UPGRADES){
   if(u.category==='Muffins')continue
   for(let x=0;x<u.maxLevel;x++){
    const cost=globalCost(u.id,x)
    if(cost.scraps!==undefined||cost.muffins!==undefined||decimal(cost.pies??'0').gt('1e9')||decimal(cost.rotations??'0').gt(10000))break
    next.upgrades[u.id]=x+1
   }
  }
 }
 if(feeds>=4){next.upgrades[UPGRADE.anotherOne]=1;next.upgrades[UPGRADE.multipliers]=1}
 for(const [id,kind] of [[UPGRADE.anotherOne,'addition'],[UPGRADE.multipliers,'multiplication']] as const){
  if(!next.upgrades[id])continue
  const recipe=SUPPORT_GRANTS[kind],slot=createSlot('s'+next.nextSlot++,recipe.slotDefinitionId),wheel=createWheel(recipe.wheelId+'-feed'+feeds,recipe.wheelDefinitionId)
  wheel.slots[0]=slot.id;next.slots.push(slot);next.wheels.push(wheel);next.loadout.supportWheelIds.push(wheel.id)
 }
 const seed=(c:'pies'|'rotations'|'scraps',value:string)=>{next[c]=value;next.prestige.earned[c]=value;const key=c==='pies'?'lifetimePies':c==='rotations'?'lifetimeRotations':'lifetimeScraps';next[key]=plus(next[key],value)}
 seed('pies',feeds>=3?'1000000':'0');seed('rotations',feeds>=3?'10000':'0');seed('scraps',amount(next.upgrades[UPGRADE.appleMuffin]))
 if(next.upgrades[UPGRADE.spinningForSlots])grantSlotchaGift(next,random)
 next.automatic=state.automatic&&next.upgrades[UPGRADE.infiniteEnergyGlitch]>0
 return advanceGuide(next)
}
// Every call is one loaded-second batch; missed seconds are never replayed.
export function autoBuy(state:GameState,now:number,random:()=>number,devLocal=false):GameState{
 if(state.prestige.feeds<10||state.prestige.animation)return state
 const a=state.prestige.automation
 if(a.feed&&!feedProblem(state)&&decimal(feedGain(state)).gte(a.feedAt))return feedProgress(state,now,random,true)
 let next=state
 const attempt=(action:Parameters<typeof transact>[1])=>{try{next=transact(next,action,random)}catch(e){if(!(e instanceof RuleRejection))throw e}}
 const ids=[state.loadout.mainWheelId,...state.loadout.supportWheelIds]
 ids.forEach((id,i)=>{for(const slotId of state.wheels.find(w=>w.id===id)!.slots){if(!slotId)continue;if(a.prestige[i])attempt({type:'prestige-slot',slotId});if(a.levels[i])attempt({type:'upgrade-slot',slotId,mode:'max'})}})
 if(a.slotcha){try{if(next.slotcha.offer)next=claimSlotcha(next,now);else if(!next.slotcha.pending)next=acceptSlotcha(next,now,random,{devLocal})}catch(e){if(!(e instanceof RuleRejection))throw e}}
 return next===state?state:{...next,revision:nextRevision(state.revision)}
}
