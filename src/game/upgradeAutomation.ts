import {UPGRADES} from '../content/upgrades'
import {transact} from './engine'
import {upgradeVisible} from './guide'
import {canAfford,globalCost} from './costs'
import {priceCosts} from './prices'
import {NumericRangeError,RuleRejection} from './errors'
import {CURRENCIES} from './types'
import type {GameState} from './types'
// One catalog pass per loaded second. Recheck prerequisites on the current draft;
// newly available earlier entries are picked up by the following batch.
export function automateUpgrades(state:GameState,random:()=>number):GameState{
 let next=state
 for(const definition of UPGRADES){
  if(next.upgrades[definition.id]>=definition.maxLevel||!upgradeVisible(next,definition)||definition.requires&&!next.upgrades[definition.requires])continue
  try{
   const costs=priceCosts(globalCost(definition.id,next.upgrades[definition.id])),currencies=CURRENCIES.filter(c=>costs[c]!==undefined)
   if(!currencies.length||!currencies.every(c=>next.prestige.automation.upgrades[c])||!canAfford(next,costs))continue
   next=transact(next,{type:'buy-global',upgradeId:definition.id,mode:100},random)
  }catch(error){if(!(error instanceof RuleRejection)&&!(error instanceof NumericRangeError))throw error}
 }
 return next
}
