import {useMemo} from 'react'
import type {ReactNode} from 'react'
import {SlotValueContext} from './slotValueDisplay'
import type {SlotValueMode} from './slotValueDisplay'
export function SlotValueProvider({mode,wheelId,children}:{mode:SlotValueMode;wheelId?:string;children:ReactNode}){
 const value=useMemo(()=>({mode,wheelId}),[mode,wheelId])
 return <SlotValueContext.Provider value={value}>{children}</SlotValueContext.Provider>
}
