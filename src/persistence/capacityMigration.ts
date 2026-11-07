import { decimal } from '../game/numbers'
import { getSlot,slotEffect,slotCapacity,wheelDefinition } from '../game/entities'
import { assertNever } from '../game/errors'
import type { GameState,WheelInstance,SlotInstance } from '../game/types'
// Frozen consumed-capacity rule for schemas 6..10. Current state never uses it.
function previousSlotCapacity(slot:SlotInstance):number {
  const effect=slotEffect(slot),b=decimal(effect.value)
  let argument=b,factor:number
  switch(effect.type){case 'resource':factor=1;break;case 'add':if(b.lte(2))return 1;argument=b.minus(2);factor=2;break;case 'multiply':if(b.lte(2))return 1;argument=b.minus(2);factor=4;break;case 'modifier':throw Error('Unsupported previous modifier capacity.');default:return assertNever(effect,'Previous capacity')}
  return decimal(slot.quality).times(slot.purity).sqrt().times(argument.log(10).times(factor).floor()).ceil().clamp(1,Infinity).toNumber()
}
export const previousUsedCapacity=(state:GameState,wheel:WheelInstance)=>wheel.slots.reduce((sum,id)=>sum+(id===null?0:previousSlotCapacity(getSlot(state,id))),0)
// Call only after validating the complete source under its supported old rule.
export function reconcileCapacity(state:GameState):GameState {
  const next=structuredClone(state)
  for(const wheel of next.wheels){
    let used=0
    const maximum=wheelDefinition(wheel).maxCapacity
    wheel.slots=wheel.slots.map(id=>{
      if(id===null)return null
      const capacity=slotCapacity(getSlot(next,id))
      if(used+capacity<=maximum){used+=capacity;return id}
      next.inventory.push(id)
      return null
    })
  }
  return next
}
