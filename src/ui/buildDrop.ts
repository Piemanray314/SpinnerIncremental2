import {activeWheels,replacementProblem,wheelSwapProblem} from '../game/entities'
import {equippedScrapProblem} from '../game/scrapping'
import {slotMoveProblem} from '../game/slotMoves'
import {spinEditProblem} from '../game/actionRules'
import type {Action,GameState} from '../game/types'
import {supportCapacity} from '../game/progression'
import {wheelDefinition} from '../game/entities'

export type BuildDragItem={kind:'slot';id:string;from?:{wheelId:string;position:number}}|{kind:'wheel';id:string;from?:never}
export type BuildDropTarget={wheelId:string;position:number|null;kind?:'wheel'}|{kind:'empty';position:number}|{kind:'inventory'}|{kind:'scrap'}
export function planBuildDrop(state:GameState,item:BuildDragItem,target:BuildDropTarget,disabled=false):{action:Action|null;problem:string|null}{
 const reject=(problem:string)=>({action:null,problem}),nothing={action:null,problem:null}
 if(disabled)return reject('Build is unavailable right now.')
 if(item.from){
  const from=item.from,source=state.wheels.find(w=>w.id===from.wheelId)
  if(!source||!Number.isInteger(from.position)||from.position<0||source.slots[from.position]!==item.id)return reject('The equipped slot changed. Select it again.')
 }
 let action:Action
 if(target.kind==='inventory'){
  if(!item.from)return nothing
  action={type:'remove-slot',...item.from,slotId:item.id}
 }else if(target.kind==='scrap'){
  if(!item.from)return reject('Drop an equipped slot here to scrap it.')
  const problem=equippedScrapProblem(state,item.from.wheelId,item.from.position,item.id)
  if(problem)return reject(problem)
  action={type:'scrap-equipped',...item.from,slotId:item.id}
 }else if(target.kind==='empty'){
  const wheel=item.kind==='wheel'?state.wheels.find(w=>w.id===item.id):null
  if(!wheel||!wheelDefinition(wheel).roles.includes('support')||activeWheels(state).some(w=>w.id===wheel.id))return reject('Choose an unequipped support wheel.')
  if(!Number.isInteger(target.position)||target.position<1||target.position>supportCapacity(state.upgrades)||state.loadout.supportWheelIds[target.position-1])return reject('Select an empty unlocked wheel position.')
  action={type:'add-wheel',wheelId:wheel.id,position:target.position-1}
 }else{
 const wheel=state.wheels.find(w=>w.id===target.wheelId)
 if(!wheel||!activeWheels(state).some(w=>w.id===wheel.id))return reject('Select an equipped wheel.')
 if(item.kind==='slot'){
  if(!state.slots.some(s=>s.id===item.id)||!item.from&&!state.inventory.includes(item.id))return reject('This slot is no longer available.')
  const position=target.position??wheel.slots.indexOf(null)
  if(position<0)return reject('Drop on a wheel position to replace its slot.')
  if(item.from){
   action={type:'move-slot',...item.from,slotId:item.id,targetWheelId:wheel.id,targetPosition:position}
   const problem=slotMoveProblem(state,action);if(problem)return reject(problem)
   if(item.from.wheelId===wheel.id&&item.from.position===position)return nothing
  }else{
  const problem=replacementProblem(state,wheel,position,item.id)
  if(problem)return reject(problem.includes('capacity')?'Not enough capacity.':problem)
  action={type:'swap',wheelId:wheel.id,position,inventorySlotId:item.id}
  }
 }else{
  if(!state.wheels.some(w=>w.id===item.id))return reject('This wheel is no longer available.')
  if(activeWheels(state).some(w=>w.id===item.id))return reject('Choose an unequipped wheel.')
  const problem=wheelSwapProblem(state,wheel.id,item.id)
  if(problem)return reject(problem)
  action={type:'swap-wheel',activeWheelId:wheel.id,selectedWheelId:item.id}
 }
 }
 const problem=spinEditProblem(state,action)
 return problem?reject(problem):{action,problem:null}
}
