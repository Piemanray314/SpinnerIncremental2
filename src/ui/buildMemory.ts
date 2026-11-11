import {buildFocus} from './itemSelection'
import type {BuildMemory} from './uiSession'
import type {GameState} from '../game/types'
import type {OwnershipIndex} from '../game/ownership'
// UI memory can outlive scrapped items or a complete feed run. Never send stale
// IDs into authoritative entity lookups while merely rendering the workbench.
export function reconcileBuildMemory(state:GameState,memory:BuildMemory,index:OwnershipIndex):BuildMemory{
 const wheel=index.wheels.get(memory.wheelId)
 if(wheel&&(!memory.ownedWheelId||index.wheels.has(memory.ownedWheelId))&&(!memory.inventoryId||index.slots.has(memory.inventoryId))&&(memory.position===null||Number.isInteger(memory.position)&&memory.position>=0&&memory.position<wheel.slots.length))return memory
 const focus=buildFocus(state,{kind:memory.kind,id:(memory.kind==='wheel'?memory.ownedWheelId:memory.inventoryId)??''})
 return {...memory,...focus,lastSelected:focus.kind==='wheel'?'list-wheel':focus.position===null?'list-slot':'wheel-position',lastSlotSource:focus.position===null?'list-slot':'wheel-position'}
}
