import {consecutiveCosts} from '../../src/game/costs'
import {decimal} from '../../src/game/numbers'
import {CURRENCIES} from '../../src/game/types'
import type {Costs,Price,PurchaseQuote} from '../../src/game/types'
// Independent exact descending enumeration, shared across wallet probes. It
// neither calls the optimized individual quote nor uses its precision-tail rule.
export function pricingOracle(prices:readonly Price[],from:number){
 const totals=new Map<number,Costs>()
 const total=(count:number)=>{let value=totals.get(count);if(!value){value=consecutiveCosts(from,count,level=>prices[level-from]);totals.set(count,value)}return value}
 return (wallet:Costs):PurchaseQuote=>{
  let low=0,high=prices.length+1
  while(low+1<high){const mid=low+Math.floor((high-low)/2),cost=total(mid);if(CURRENCIES.every(c=>decimal(wallet[c]??'0').gte(cost[c]??'0')))low=mid;else high=mid}
  return {count:low,costs:low?total(low):{...prices[0]} as Costs,from,to:from+low,capped:false,free:false}
 }
}
