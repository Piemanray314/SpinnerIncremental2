import {SAVE_LIMITS} from './limits'
import {UPGRADE} from '../content/upgradeIds'
import {SLOT_COLOR_WEIGHTS} from '../content/slotNames'
import {SLOT_COLORS} from '../content/slotColors'
import {FEED_UNLOCK} from './featureGates'
import {createWheel} from './entities'
import {amount,decimal,minus} from './numbers'
import {rollWeighted,rolledValue,weightedChoice,weightedIndex} from './weightedWheel'
import {initialAngle,normalize} from './geometry'
import {economicDraft} from './draft'
import {nextRevision} from './revision'
import {notifyOwned} from './notifications'
import {scrapItem} from './scrapping'
import {RuleRejection,CalculationError} from './errors'
import type {GameState} from './types'
import type {WheelchaBonus,WheelchaResult,WheelchaRoll,WheelchaState} from './wheelchaTypes'
export const wheelchaPrice=(accepted:number)=>({scraps:amount(decimal(10).pow(accepted+1))})
export const initialWheelchaResult=(color:WheelchaResult['color']):WheelchaResult=>({positions:8,quality:1,purity:1,baseCapacity:4,baseCriticalChance:0,color})
export const hitEntries=(hits:number,stacking=0,winning=0)=>hits<10+stacking?[{value:'red' as const,weight:90-winning},{value:'green' as const,weight:10+stacking-hits}]:[{value:'red' as const,weight:90-winning}]
export function bonusEntries(result:WheelchaResult){return ([['fewer',25],['capacity',25],['purity',15],['quality',15],['critical',10],['more',10]] as const).filter(([kind])=>kind!=='fewer'||result.positions>3).filter(([kind])=>kind!=='more'||result.positions<10).map(([value,weight])=>({value,weight}))}
export function applyWheelchaBonus(result:WheelchaResult,bonus:WheelchaBonus):WheelchaResult{const next={...result};switch(bonus){case 'fewer':next.positions--;break;case 'more':next.positions++;break;case 'capacity':next.baseCapacity+=2;break;case 'purity':next.purity++;break;case 'quality':next.quality++;break;case 'critical':next.baseCriticalChance+=10;break}return next}
export function generateWheelcha(id:number,now:number,random:()=>number,upgrades:[number,number]=[0,0]):WheelchaRoll{
 let result=initialWheelchaResult(weightedChoice(SLOT_COLOR_WEIGHTS,random));const stages:WheelchaRoll['stages']=[]
 for(let hits=0;hits<=10+upgrades[0];hits++){const roll=rollWeighted(hitEntries(hits,...upgrades),random);stages.push({kind:'hit',roll});if(rolledValue(roll)==='red')break;const bonus=rollWeighted(bonusEntries(result),random);stages.push({kind:'bonus',roll:bonus});result=applyWheelchaBonus(result,rolledValue(bonus))}
 return {version:2,upgrades:[...upgrades],id,startedAt:now,stageMs:3000,pauseMs:1000,paidScraps:wheelchaPrice(id-1).scraps,stages,result}
}
export const wheelchaDuration=(roll:WheelchaRoll)=>roll.stages.length*(roll.stageMs+roll.pauseMs)
export function wheelchaPhase(roll:WheelchaRoll,elapsed:number){const step=roll.stageMs+roll.pauseMs,time=Math.max(0,elapsed),index=Math.min(roll.stages.length-1,Math.floor(time/step));return {index,start:index*step,holding:time-index*step>=roll.stageMs,finished:time>=wheelchaDuration(roll)}}
const fail=(valid:unknown):void=>{if(!valid)throw new CalculationError('WHEELCHA_SNAPSHOT','Invalid accepted Wheelcha result.')}
export function validateWheelchaRoll(roll:WheelchaRoll):void{
 const upgrades=roll?.version===2?roll.upgrades:[0,0]
 fail(Array.isArray(upgrades)&&upgrades.length===2&&Number.isInteger(upgrades[0])&&upgrades[0]>=0&&upgrades[0]<=80&&Number.isInteger(upgrades[1])&&upgrades[1]>=0&&upgrades[1]<=50)
 fail(roll&&(roll.version===1||roll.version===2)&&Number.isSafeInteger(roll.id)&&roll.id>0&&Number.isSafeInteger(roll.startedAt)&&roll.startedAt>=0&&roll.stageMs===3000&&roll.pauseMs===1000&&roll.paidScraps===wheelchaPrice(roll.id-1).scraps&&Array.isArray(roll.stages)&&roll.stages.length>=1&&roll.stages.length<=2*(10+upgrades[0])+1&&Object.hasOwn(SLOT_COLORS,roll.result?.color))
 let result=initialWheelchaResult(roll.result.color),hits=0,expectBonus=false,ended=false
 for(const stage of roll.stages){fail(!ended&&stage.kind===(expectBonus?'bonus':'hit'));const entries=expectBonus?bonusEntries(result):hitEntries(hits,...upgrades),r=stage.roll;fail(r&&Array.isArray(r.entries)&&r.entries.length===entries.length&&r.entries.every((entry,i)=>entry.value===entries[i].value&&entry.weight===entries[i].weight)&&Number.isInteger(r.index)&&r.index>=0&&r.index<entries.length&&r.from===0&&Number.isFinite(r.travel)&&r.travel>=1080&&r.travel<1440&&Number.isFinite(r.to)&&r.to>=0&&r.to<360&&Math.abs(normalize(r.travel)-r.to)<1e-7&&weightedIndex(entries,-r.to)===r.index)
  if(stage.kind==='bonus'){result=applyWheelchaBonus(result,rolledValue(stage.roll));expectBonus=false}else if(rolledValue(stage.roll)==='red')ended=true;else{hits++;expectBonus=true}
 }
 fail(ended&&!expectBonus&&(Object.keys(result) as (keyof WheelchaResult)[]).every(key=>result[key]===roll.result[key]))
}
export function validateWheelcha(state:WheelchaState):void{
 fail(state&&Number.isSafeInteger(state.accepted)&&state.accepted>=0&&state.accepted<1e15-1&&Number.isSafeInteger(state.claimed)&&state.claimed>=0&&state.claimed<=state.accepted&&!(state.pending&&state.offer)&&(state.lastWheelId===null||typeof state.lastWheelId==='string'))
 const roll=state.pending??state.offer;if(roll){validateWheelchaRoll(roll);fail(state.accepted===state.claimed+1&&roll.id===state.accepted)}else fail(state.accepted===state.claimed)
}
export function createRolledWheel(id:string,roll:WheelchaRoll){const {positions,quality,purity,color,baseCapacity,baseCriticalChance}=roll.result;return {...createWheel(id,'add-frame'),quality,purity,angle:initialAngle(positions),slots:Array<string|null>(positions).fill(null),wheelcha:{color,baseCapacity,baseCriticalChance}}}
export function acceptWheelcha(state:GameState,now:number,random:()=>number):GameState{
 if(state.prestige.feeds<FEED_UNLOCK.wheelcha)throw new RuleRejection('Unlock Wheelcha first.')
 if(state.prestige.animation||state.wheelcha.pending||state.wheelcha.offer)throw new RuleRejection('Finish the current Wheelcha result first.')
 if(state.wheels.length>=SAVE_LIMITS.wheels)throw new RuleRejection('Wheel inventory is full.')
 if(!Number.isSafeInteger(now)||now<0||state.wheelcha.accepted>=1e15-2)throw new RuleRejection('Cannot start this wheel roll safely.')
 const price=wheelchaPrice(state.wheelcha.accepted);if(decimal(state.scraps).lt(price.scraps))throw new RuleRejection('You cannot afford this wheel roll.')
 const pending=generateWheelcha(state.wheelcha.accepted+1,now,random,[state.upgrades[UPGRADE.stackingTheWheel],state.upgrades[UPGRADE.winningFormula]])
 return {...state,scraps:minus(state.scraps,price.scraps),revision:nextRevision(state.revision),wheelcha:{...state.wheelcha,accepted:pending.id,pending}}
}
export function settleWheelcha(state:GameState,elapsed:number):GameState{const roll=state.wheelcha.pending;if(!roll||!Number.isFinite(elapsed)||elapsed<wheelchaDuration(roll))return state;validateWheelcha(state.wheelcha);return {...state,revision:nextRevision(state.revision),wheelcha:{...state.wheelcha,pending:null,offer:roll}}}
export interface WheelchaClaim {id:number;startedAt:number;scrap?:boolean;confirmedCount?:number}
export function claimWheelcha(state:GameState,request:WheelchaClaim):GameState{
 const offer=state.wheelcha.offer;if(!offer||offer.id!==request.id||offer.startedAt!==request.startedAt)throw new RuleRejection('The wheel result changed. Review it again.')
 if(state.prestige.animation||state.wheels.length>=SAVE_LIMITS.wheels)throw new RuleRejection('Cannot claim this wheel right now.')
 validateWheelcha(state.wheelcha);const next=economicDraft(state),id='wheelcha-'+state.prestige.feeds+'-'+offer.id;if(next.wheels.some(w=>w.id===id))throw new RuleRejection('This wheel was already claimed.')
 next.wheels.push(createRolledWheel(id,offer));notifyOwned(next,[],[id]);next.wheelcha={...next.wheelcha,offer:null,claimed:offer.id,lastWheelId:id}
 if(request.scrap){if(next.confirmScrapping&&request.confirmedCount!==next.wheels.length)throw new RuleRejection('Your collection changed. Confirm this wheel scrap again.');scrapItem(next,'wheel',id,request.confirmedCount)}
 next.revision=nextRevision(next.revision);return next
}
