import {freshCombo} from './combos'
import type {GameState} from './types'

// Only call on a validated source or an authoritative command draft. Ownership
// is moved, never reconstructed: inventory order then wheel/position order.
export function emptyInactiveWheels(state:GameState):GameState{
 const active=new Set([state.loadout.mainWheelId,...state.loadout.supportWheelIds])
 const returned=state.wheels.filter(w=>!active.has(w.id)).flatMap(w=>w.slots.filter((id):id is string=>id!==null))
 if(!returned.length)return state
 return {...state,inventory:[...state.inventory,...returned],wheels:state.wheels.map(w=>active.has(w.id)||w.slots.every(id=>id===null)?w:{...w,slots:w.slots.map(()=>null),combo:freshCombo()})}
}
