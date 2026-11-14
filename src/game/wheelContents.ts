import {freshCombo} from './combos'
import type {GameState} from './types'

// Only call on a validated source or an authoritative command draft. Ownership
// is moved, never reconstructed: inventory order then wheel/position order.
export function emptyInactiveWheels(state:GameState):GameState{
 const active=new Set([state.loadout.mainWheelId,...state.loadout.supportWheelIds])
 const returned:string[]=[],emptied=new Set<string>()
 for(const wheel of state.wheels){
  if(active.has(wheel.id))continue
  for(const id of wheel.slots)if(id!==null){returned.push(id);emptied.add(wheel.id)}
 }
 if(!returned.length)return state
 return {...state,inventory:[...state.inventory,...returned],wheels:state.wheels.map(w=>emptied.has(w.id)?{...w,slots:w.slots.map(()=>null),combo:freshCombo()}:w)}
}
