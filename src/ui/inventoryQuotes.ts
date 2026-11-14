import {canPrestigeSlot,slotPrestigeQuote,slotLevelQuote} from '../game/costs'
import {quoteWheelLevels} from '../game/individualQuotes'
import {CURRENCIES} from '../game/types'
import type {GameState,SlotInstance,WheelInstance,PurchaseQuote} from '../game/types'

type Quotes={one:PurchaseQuote;max:PurchaseQuote}
// Read-only, bounded cache. Notification/playtime snapshots and reselecting an
// unchanged item reuse quotes; balances and every pricing/cap input invalidate.
export function createInventoryQuotes(){
  const cache=new Map<string,Quotes>()
  return (state:Pick<GameState,'pies'|'rotations'|'scraps'|'muffins'>,item:SlotInstance|WheelInstance,kind:'slot'|'wheel'):Quotes=>{
    const key=JSON.stringify([kind,item.definitionId,item.level,item.quality,item.purity,'tier' in item?item.tier:null,'baseValue' in item?item.baseValue:null,'wheelcha' in item&&!!item.wheelcha,...CURRENCIES.map(currency=>state[currency])])
    const previous=cache.get(key)
    if(previous)return previous
    let result:Quotes
    if(kind==='slot'){
      const slot=item as SlotInstance
      result={one:canPrestigeSlot(slot)?slotPrestigeQuote(state,slot):slotLevelQuote(state,slot,1),max:slotLevelQuote(state,slot,'max')}
    }else{
      const wheel=item as WheelInstance
      result={one:quoteWheelLevels(state,wheel,1),max:quoteWheelLevels(state,wheel,'max')}
    }
    if(cache.size>=512)cache.delete(cache.keys().next().value!)
    for(const quote of [result.one,result.max]){Object.freeze(quote.costs);if(quote.problem)Object.freeze(quote.problem);Object.freeze(quote)}
    Object.freeze(result)
    cache.set(key,result)
    return result
  }
}

export const readInventoryQuotes=createInventoryQuotes()
