import type {GameState} from './types'
// Mutable branches belong to the command. Accepted acquisition/Play graphs are shared.
export function economicDraft(state:GameState,copyItems:{slots?:boolean;wheels?:boolean}={slots:true,wheels:true}):GameState{
 const {last,pending,wheelcha,slotcha,slots,wheels,...economic}=state
 return {
  ...structuredClone(economic),
  slots:copyItems.slots?slots.map(slot=>({...slot})):[...slots],
  wheels:copyItems.wheels?wheels.map(wheel=>({
   ...wheel,slots:[...wheel.slots],combo:{...wheel.combo},
   ...(wheel.wheelcha?{wheelcha:{...wheel.wheelcha}}:{})
  })):[...wheels],
  slotcha:{...slotcha},wheelcha:{...wheelcha},last,pending
 }
}
