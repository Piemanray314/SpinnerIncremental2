import {slotDefinition} from '../game/entities'
import {useCollectionState} from './collectionState'
import {useOwnershipIndex} from './ownershipContext'
import {createContext,useContext,useMemo} from 'react'
import {createSlotValueCache} from './slotValueCache'
import {slotTextForEffect} from '../presentation/calculations'
import {useFormatting} from './useFormatting'
import type {GameState} from '../game/types'
import type {FormatOptions} from '../presentation/numbers'
export type SlotValueMode='base'|'effective'
export const SlotValueContext=createContext<{mode:SlotValueMode;wheelId?:string}>({mode:'effective'})
const readSlotValues=createSlotValueCache()
export function useSlotDisplay(state:GameState,override?:{id:string;level:number}){
 const {mode,wheelId}=useContext(SlotValueContext),{options}=useFormatting()
 const index=useOwnershipIndex(state),inputs=useCollectionState(state),id=override?.id,level=override?.level
 const value=useMemo(()=>{const slot=id?index.slots.get(id):undefined;return readSlotValues(inputs,mode,wheelId,index,slot&&level!==undefined?{...slot,level}:undefined)},[inputs,mode,wheelId,index,id,level])
 return useMemo(()=>{
  const texts=new Map<string,string>()
  return {mode,value,text:(id:string,explicitWheel?:string,display:FormatOptions={})=>{
   const numeric=value(id,explicitWheel),key=JSON.stringify([id,explicitWheel,numeric,display]),cached=!display.notation?texts.get(key):undefined
   if(cached!==undefined)return cached
   const text=slotTextForEffect(slotDefinition(index.slots.get(id)!).effect,numeric,{...options,...display})
   if(!display.notation){if(texts.size>=2048)texts.delete(texts.keys().next().value!);texts.set(key,text)}
   return text
  }}
 },[mode,value,index,options])
}
