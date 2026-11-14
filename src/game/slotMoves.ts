import {slotCapacity,slotType,usedCapacity,wheelCapacity,wheelDefinition} from './entities'
import type {Action,GameState} from './types'

export type SlotMove=Extract<Action,{type:'move-slot'}>
// Preview and engine share both sides of a mounted exchange. Reject before
// mutation if either wheel would exceed its budget or receive an invalid type.
export function slotMoveProblem(state:GameState,move:SlotMove):string|null{
 const source=state.wheels.find(w=>w.id===move.wheelId),target=state.wheels.find(w=>w.id===move.targetWheelId)
 const active=new Set([state.loadout.mainWheelId,...state.loadout.supportWheelIds])
 if(!source||!target||!active.has(source.id)||!active.has(target.id))return 'Select equipped wheels.'
 if(!Number.isInteger(move.position)||move.position<0||move.position>=source.slots.length||source.slots[move.position]!==move.slotId)return 'The equipped slot changed. Select it again.'
 if(!Number.isInteger(move.targetPosition)||move.targetPosition<0||move.targetPosition>=target.slots.length)return 'Select a wheel position.'
 const slots=new Map(state.slots.map(slot=>[slot.id,slot])),slot=slots.get(move.slotId),otherId=target.slots[move.targetPosition],other=otherId===null?undefined:slots.get(otherId)
 if(!slot)return 'This slot is no longer owned.'
 if(!wheelDefinition(target).compatibleTypes.includes(slotType(slot))||other&&!wheelDefinition(source).compatibleTypes.includes(slotType(other)))return 'This slot does not fit this wheel.'
 if(source.id!==target.id){
  const cost=slotCapacity(slot),otherCost=other?slotCapacity(other):0
  if(usedCapacity(state,target,slots)-otherCost+cost>wheelCapacity(target,state)||usedCapacity(state,source,slots)-cost+otherCost>wheelCapacity(source,state))return 'Not enough capacity.'
 }
 return null
}
