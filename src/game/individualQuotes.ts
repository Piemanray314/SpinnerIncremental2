import {individualPrices} from './individualPrices'
import {amount,decimal,plus} from './numbers'
import type {Amount} from './numbers'
import {ConfigurationError,NumericRangeError,requireConfiguration} from './errors'
import {CURRENCIES} from './types'
import type {Currency,BuyMode,PurchaseQuote,SlotInstance,WheelInstance} from './types'

type Wallet=Partial<Record<Currency,Amount>>
export const INDIVIDUAL_BUY_MAX_LIMIT=100

// Closed to current single-currency, positive, nondecreasing item curves.
// Descending 40-digit addition is unchanged. If adding p leaves T unchanged,
// every earlier price <=p also leaves T unchanged, so the tail is exactly inert
// under the existing rounding policy (even if its real-number sum is nonzero).
function quoteIndividual(wallet:Wallet,from:number,maximum:number,mode:BuyMode,currency:'pies'|'rotations',price:(level:number)=>Amount,bulkLimit:number,minimum:number):PurchaseQuote{
  requireConfiguration([1,10,100,'max'].includes(mode),'PURCHASE_MODE','Unknown purchase quantity.')
  requireConfiguration(Number.isSafeInteger(from)&&from>=minimum&&Number.isSafeInteger(maximum)&&Number.isSafeInteger(bulkLimit)&&bulkLimit>0,'PRICE_LEVEL','Invalid individual price range.')
  const limit=Math.min(maximum-from,mode==='max'?bulkLimit:mode)
  if(limit<=0)return {count:0,costs:{},from,to:from,capped:true}
  try{
    // Validate the smallest price even if a bounded scan skips the early range.
    // Positivity plus monotonicity then covers every omitted level.
    const nextPrice=price(from)
    const balances=CURRENCIES.map(c=>decimal(wallet[c]??'0')),balance=balances[CURRENCIES.indexOf(currency)],funded=balances.every(value=>value.gte(0))
    let affordableTotal:Amount=nextPrice
    const affordable=(count:number)=>{
      if(!funded)return false
      try{
        let total='0'
        for(let offset=count-1;offset>=0;offset--){
          const next=plus(total,price(from+offset))
          // Partial totals are nondecreasing: an over-budget prefix proves
          // rejection without evaluating or charging the remaining prices.
          if(decimal(next).gt(balance))return false
          if(next===total)break
          total=next
        }
        affordableTotal=total
        return true
      }catch(error){if(error instanceof NumericRangeError)return false;throw error}
    }
    // Test the requested endpoint first, then search only if it cannot be paid.
    // This avoids repeatedly rebuilding prefixes when the full batch is funded.
    let low=0,high=limit
    if(affordable(limit))low=limit
    else while(low+1<high){const mid=low+Math.floor((high-low)/2);if(affordable(mid))low=mid;else high=mid}
    const cost=low?affordableTotal:nextPrice
    return {count:low,costs:{[currency]:amount(cost)},from,to:from+low,capped:false,free:false}
  }catch(error){
    if(error instanceof ConfigurationError)return {count:0,costs:{},from,to:from,capped:false,unavailable:'configuration',problem:{checkId:error.checkId,detail:error.message}}
    if(error instanceof NumericRangeError)return {count:0,costs:{},from,to:from,capped:false,unavailable:'numeric'}
    throw error
  }
}

// bulkLimit is an explicit calculation policy, not a saved unlock or action.
// Current engine/UI callers use 100; larger pure quotes support future tuning.
export function quoteSlotLevels(wallet:Wallet,slot:SlotInstance,maximum:number,mode:BuyMode,bulkLimit=INDIVIDUAL_BUY_MAX_LIMIT){
  return quoteIndividual(wallet,slot.level,maximum,mode,'pies',level=>individualPrices.slot(level,slot),bulkLimit,1)
}
export function quoteWheelLevels(wallet:Wallet,wheel:WheelInstance,mode:BuyMode,bulkLimit=INDIVIDUAL_BUY_MAX_LIMIT){
  return quoteIndividual(wallet,wheel.level,Number.MAX_SAFE_INTEGER,mode,'rotations',level=>individualPrices.wheel(level,wheel),bulkLimit,0)
}
