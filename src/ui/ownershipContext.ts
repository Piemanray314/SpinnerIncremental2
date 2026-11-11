import {createContext,useContext,useMemo} from 'react'
import {ownershipIndex} from '../game/ownership'
import type {OwnershipIndex} from '../game/ownership'
import type {GameState} from '../game/types'
export const OwnershipContext=createContext<OwnershipIndex|null>(null)
export function useOwnershipIndex({slots,wheels,loadout}:GameState){
 const shared=useContext(OwnershipContext)
 return useMemo(()=>shared&&shared.sourceSlots===slots&&shared.sourceWheels===wheels&&shared.sourceLoadout===loadout?shared:ownershipIndex({slots,wheels,loadout}),[shared,slots,wheels,loadout])
}
