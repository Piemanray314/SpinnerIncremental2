import {slotValue,slotCalculation} from '../game/trace'
import {snapshotUpgrades} from '../game/snapshots'
import {freshUpgrades} from '../content/upgrades'
import {ownershipIndex} from '../game/ownership'
import type {OwnershipIndex} from '../game/ownership'
import type {SlotInstance} from '../game/types'
const BASE_UPGRADES=Object.freeze(snapshotUpgrades(freshUpgrades()))
import {wheelDefinition} from '../game/entities'
import type {GameState} from '../game/types'

// Cache numeric projections by their actual inputs across immutable snapshots.
// Amount strings only: no mutable state, trace trees or saves are retained.
export function createSlotValueCache(){
  const values=new Map<string,{key:string;value:string}>()
  return (state:Pick<GameState,'slots'|'wheels'|'loadout'|'upgrades'>,mode:'base'|'effective',wheelId?:string,index:OwnershipIndex=ownershipIndex(state),override?:SlotInstance)=>{
    const {slots,wheels,mounted}=index
    const spinUpgrades=mode==='base'?BASE_UPGRADES:snapshotUpgrades(state.upgrades)
    const upgrades=JSON.stringify(spinUpgrades)
    return (id:string,explicitWheel?:string)=>{
      const context=mode==='base'?undefined:explicitWheel??wheelId??mounted.get(id),slot=override?.id===id?override:slots.get(id),wheel=context?wheels.get(context):undefined
      if(!slot||context&&!wheel)return slotValue(state,id,context)
      const key=JSON.stringify([slot.definitionId,slot.level,slot.baseValue,slot.quality,slot.purity,wheel?.level??0,wheel?wheelDefinition(wheel).type:'Resource',upgrades])
      const identity=JSON.stringify([id,context]),previous=values.get(identity)
      if(previous?.key===key)return previous.value
      const value=slotCalculation(slot,wheel?.level??0,spinUpgrades,'pies',wheel?wheelDefinition(wheel).type:'Resource').value
      if(values.size>=2048)values.delete(values.keys().next().value!)
      values.set(identity,{key,value})
      return value
    }
  }
}
