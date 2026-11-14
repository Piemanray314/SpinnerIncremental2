import {slotPriceAt} from '../../src/game/itemMath'
import {individualPrices} from '../../src/game/individualPrices'
import type {SlotInstance} from '../../src/game/types'
export const slotCost=(level:number,slot?:SlotInstance)=>({pies:individualPrices.slot(level,slot)})

// At this tiny base the pre-factor price clamps to one throughout q/p 1..20.
// Exercise the actual production curve rather than a test-only production export.
export const itemPriceFactor=(quality:number,purity:number)=>slotPriceAt(1,'0.1',quality,purity)
