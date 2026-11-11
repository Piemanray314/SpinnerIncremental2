import {useMemo} from 'react'
import type {GameState} from '../game/types'
// Collection projections deliberately ignore wallets, clocks, accepted spins and settings.
export function useCollectionState({slots,wheels,inventory,loadout,upgrades}:GameState){
 return useMemo(()=>({slots,wheels,inventory,loadout,upgrades}),[slots,wheels,inventory,loadout,upgrades])
}
