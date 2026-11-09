import {slotValue} from '../game/trace'
import {wheelDefinition} from '../game/entities'
import type {GameState} from '../game/types'

// Cache numeric projections by their actual inputs across immutable snapshots.
// Amount strings only: no mutable state, trace trees or saves are retained.
export function createSlotValueCache(){
  const values=new Map<string,{key:string;value:string}>()
  return (state:GameState,mode:'base'|'effective',wheelId?:string)=>{
    const slots=new Map(state.slots.map(slot=>[slot.id,slot])),wheels=new Map(state.wheels.map(wheel=>[wheel.id,wheel]))
    const mounted=new Map(state.wheels.flatMap(wheel=>wheel.slots.filter((id):id is string=>id!==null).map(id=>[id,wheel.id] as const)))
    const preview=mode==='base'?{...state,upgrades:Object.fromEntries(Object.keys(state.upgrades).map(key=>[key,0])) as GameState['upgrades']}:state
    const upgrades=JSON.stringify(Object.entries(preview.upgrades).sort())
    return (id:string,explicitWheel?:string)=>{
      const context=mode==='base'?undefined:explicitWheel??wheelId??mounted.get(id),slot=slots.get(id),wheel=context?wheels.get(context):undefined
      if(!slot||context&&!wheel)return slotValue(preview,id,context)
      const key=JSON.stringify([slot.definitionId,slot.level,slot.baseValue,slot.quality,slot.purity,wheel?.level??0,wheel?wheelDefinition(wheel).type:'Resource',upgrades])
      const identity=JSON.stringify([id,context]),previous=values.get(identity)
      if(previous?.key===key)return previous.value
      const value=slotValue(preview,id,context)
      if(values.size>=2048)values.delete(values.keys().next().value!)
      values.set(identity,{key,value})
      return value
    }
  }
}
