import {createContext,useContext} from 'react'
import {slotValue} from '../game/trace'
import {slotTextForValue} from '../presentation/calculations'
import {useFormatting} from './useFormatting'
import type {GameState} from '../game/types'
import type {FormatOptions} from '../presentation/numbers'
export type SlotValueMode='base'|'effective'
export const SlotValueContext=createContext<{mode:SlotValueMode;wheelId?:string}>({mode:'effective'})
export function useSlotDisplay(state:GameState){
 const {mode,wheelId}=useContext(SlotValueContext),{options}=useFormatting()
 const value=(id:string,explicitWheel?:string)=>{
  const mounted=state.wheels.find(w=>w.slots.includes(id))
  if(mode==='effective')return slotValue(state,id,explicitWheel??wheelId??mounted?.id)
  const upgrades=Object.fromEntries(Object.keys(state.upgrades).map(key=>[key,0])) as GameState['upgrades']
  return slotValue({...state,upgrades},id)
 }
 return {mode,value,text:(id:string,explicitWheel?:string,display:FormatOptions={})=>slotTextForValue(state,id,value(id,explicitWheel),{...options,...display})}
}
