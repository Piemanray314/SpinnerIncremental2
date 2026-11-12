import {buildFocus} from './itemSelection'
import type {BuildMemory} from './uiSession'
import type {GameState} from '../game/types'
import type {OwnershipIndex} from '../game/ownership'
import {supportCapacity} from '../game/progression'
// UI memory can outlive scrapped items or a complete feed run. Never send stale
// IDs into authoritative entity lookups while merely rendering the workbench.
export function reconcileBuildMemory(state:GameState,memory:BuildMemory,index:OwnershipIndex):BuildMemory{
 const wheel=index.wheels.get(memory.wheelId)
 const empty=memory.kind==='wheel'&&Number.isInteger(memory.buildPosition)&&memory.buildPosition!>0&&memory.buildPosition!<=supportCapacity(state.upgrades)&&!state.loadout.supportWheelIds[memory.buildPosition!-1]
 if((wheel||empty)&&(!memory.ownedWheelId||index.wheels.has(memory.ownedWheelId))&&(!memory.inventoryId||index.slots.has(memory.inventoryId))&&(memory.position===null||wheel&&Number.isInteger(memory.position)&&memory.position>=0&&memory.position<wheel.slots.length))return memory
 const focus=buildFocus(state,{kind:memory.kind,id:(memory.kind==='wheel'?memory.ownedWheelId:memory.inventoryId)??''})
 return {...memory,...focus,buildPosition:undefined,lastSelected:focus.kind==='wheel'?'list-wheel':focus.position===null?'list-slot':'wheel-position',lastSlotSource:focus.position===null?'list-slot':'wheel-position'}
}
