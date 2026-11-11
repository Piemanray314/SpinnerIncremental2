import {globalCost,quotePurchase} from '../game/costs'
import {CURRENCIES} from '../game/types'
import type {BuyMode,GameState,UpgradeId,PurchaseQuote} from '../game/types'
export function createGlobalQuotes(){
 const entries=new Map<string,PurchaseQuote>();let pricing=globalCost
 return (state:GameState,id:UpgradeId,limit:number,mode:BuyMode,monotone:boolean)=>{
  if(pricing!==globalCost){entries.clear();pricing=globalCost}
  const from=state.upgrades[id],key=JSON.stringify([id,from,limit,mode,monotone,...CURRENCIES.map(c=>state[c])]),cached=entries.get(key)
  if(cached)return cached
  const value=quotePurchase(state,from,limit,mode,level=>globalCost(id,level),{monotone})
  if(entries.size>=128)entries.delete(entries.keys().next().value!)
  entries.set(key,value);return value
 }
}
