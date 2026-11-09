import {createContext,useContext,useMemo} from 'react'
import {createSlotValueCache} from './slotValueCache'
import {slotTextForValue} from '../presentation/calculations'
import {useFormatting} from './useFormatting'
import type {GameState} from '../game/types'
import type {FormatOptions} from '../presentation/numbers'
export type SlotValueMode='base'|'effective'
export const SlotValueContext=createContext<{mode:SlotValueMode;wheelId?:string}>({mode:'effective'})
const readSlotValues=createSlotValueCache()
export function useSlotDisplay(state:GameState){
 const {mode,wheelId}=useContext(SlotValueContext),{options}=useFormatting()
 const value=useMemo(()=>readSlotValues(state,mode,wheelId),[state,mode,wheelId])
 return useMemo(()=>({mode,value,text:(id:string,explicitWheel?:string,display:FormatOptions={})=>slotTextForValue(state,id,value(id,explicitWheel),{...options,...display})}),[mode,value,state,options])
}
