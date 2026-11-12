import type {GameState,SlotInstance,WheelInstance} from './types'
import {slotCapacity} from './entities'
// A projection of one immutable collection snapshot. No world-global ID cache.
export function ownershipIndex(state:Pick<GameState,'slots'|'wheels'|'loadout'>){
 const slots=new Map(state.slots.map(slot=>[slot.id,slot])),wheels=new Map(state.wheels.map(wheel=>[wheel.id,wheel]))
 const mounted=new Map<string,string>()
 for(const wheel of state.wheels)for(const id of wheel.slots)if(id!==null)mounted.set(id,wheel.id)
 const positionIds=[state.loadout.mainWheelId,...state.loadout.supportWheelIds],activeIds=positionIds.filter((id):id is string=>id!==null),active=new Set(activeIds),capacities=new Map<string,number>(),usage=new Map<string,number>()
 const capacity=(slot:SlotInstance)=>{let value=capacities.get(slot.id);if(value===undefined){value=slotCapacity(slot);capacities.set(slot.id,value)}return value}
 const used=(wheel:WheelInstance)=>{let value=usage.get(wheel.id);if(value===undefined){value=0;for(const id of wheel.slots)if(id!==null)value+=capacity(slots.get(id)!);usage.set(wheel.id,value)}return value}
 return {sourceSlots:state.slots,sourceWheels:state.wheels,sourceLoadout:state.loadout,slots,wheels,mounted,activeIds,positionIds,active,capacity,used,
  placement:(id:string)=>{const wheel=wheels.get(mounted.get(id)??'');return wheel?'Equipped in '+wheel.name:'Not Equipped'}}
}
export type OwnershipIndex=ReturnType<typeof ownershipIndex>
