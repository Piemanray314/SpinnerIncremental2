import type {BuyMode} from '../game/types'
import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react'
import type { SetStateAction } from 'react'
import type { CollectionFilters } from './itemFilters'
import type { buildFocus } from './itemSelection'
export type BuildMemory = ReturnType<typeof buildFocus> & { request: number; buildPosition?:number; lastSlotSource: 'list-slot' | 'wheel-position'; lastSelected: 'list-slot' | 'wheel-position' | 'list-wheel' }
export interface InventoryMemory { kind: 'slot' | 'wheel'; slotId: string | null; wheelId: string | null; slotRequest: number; wheelRequest: number }
type CollectionKey = 'Inventory:slot' | 'Inventory:wheel' | 'Build:slot' | 'Build:wheel'
export type UiMemory = Record<CollectionKey, CollectionFilters> & { inventory: InventoryMemory; build: BuildMemory; itemValues:'base'|'effective'; shopCategory:'Slots'|'Wheels'|'Slotcha'; shopBuyMode:BuyMode; muffinTab:'Feed'|'Milestones'|'Flavors'|'Factory'; muffinBuyMode:BuyMode; automationTab:'Autobuyer'|'Auto-equip'; glossaryTab:string }
export interface UiSession {
  read<K extends keyof UiMemory>(key:K):UiMemory[K]|undefined
  write<K extends keyof UiMemory>(key:K,value:UiMemory[K]):void
}
export function createUiSession(initial:Partial<UiMemory>={}):UiSession {
  const memory:Partial<UiMemory>={...initial}
  return {read:key=>memory[key],write:(key,value)=>{memory[key]=value}}
}
export const UiSessionContext = createContext<UiSession | null>(null)
// Session-only React state, never serialized. Cache synchronously so navigation
// in the same event cannot discard the final selection/filter update.
export function useUiState<K extends keyof UiMemory>(key: K, initialize: (remembered: UiMemory[K] | undefined) => UiMemory[K]) {
  const memory = useContext(UiSessionContext)
  const [value, setValue] = useState(() => initialize(memory?.read(key)))
  const latest = useRef(value)
  useEffect(() => { memory?.write(key,latest.current) }, [key,memory])
  const update = useCallback((next: SetStateAction<UiMemory[K]>) => {
    const resolved = typeof next === 'function' ? (next as (previous: UiMemory[K]) => UiMemory[K])(latest.current) : next
    latest.current = resolved
    memory?.write(key,resolved)
    setValue(resolved)
  }, [key,memory])
  return [value, update] as const
}
