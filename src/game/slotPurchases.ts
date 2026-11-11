import {canPrestigeSlot,slotLevelQuote,slotPrestigeQuote,canAfford} from './costs'
import {getSlot,slotDefinition} from './entities'
import {ConfigurationError,NumericRangeError,RuleRejection,CalculationError} from './errors'
import {validatePrice} from './prices'
import {amount,decimal,minus} from './numbers'
import {advanceGuide} from './guide'
import {nextRevision} from './revision'
import {CURRENCIES} from './types'
import type {Action,GameState} from './types'
export function purchaseSlot(state:GameState,action:Extract<Action,{type:'upgrade-slot'|'prestige-slot'}>):GameState{
 const slot=getSlot(state,action.slotId)
 if(slotDefinition(slot).levelRule==='none')throw new RuleRejection('This slot has no defined level effect.')
 if(action.type==='upgrade-slot'&&canPrestigeSlot(slot))throw new RuleRejection('Prestige this slot before buying more levels.')
 const quote=action.type==='prestige-slot'?slotPrestigeQuote(state,slot):slotLevelQuote(state,slot,action.mode??1)
 if(quote.unavailable==='configuration')throw new ConfigurationError(quote.problem!.checkId,quote.problem!.detail)
 if(quote.unavailable==='numeric')throw new NumericRangeError()
 if(!quote.count)throw new RuleRejection(quote.capped?'Maximum level reached.':'You cannot afford this purchase.')
 validatePrice(quote.free?{free:true}:quote.costs)
 if(!canAfford(state,quote.costs))throw new RuleRejection('You cannot afford this purchase.')
 const next={...state,slots:state.slots.map(item=>item.id===slot.id?{...slot,level:quote.to}:item),wheelScrapUnlocked:state.wheelScrapUnlocked||state.wheels.length>=4,revision:nextRevision(state.revision)}
 for(const currency of Object.keys(quote.costs) as (typeof CURRENCIES)[number][])next[currency]=minus(next[currency],quote.costs[currency]!)
 for(const currency of CURRENCIES)amount(next[currency])
 if(next.wheels.some(wheel=>decimal(wheel.lastUpgradeCost).gt(next.lifetimeRotations)))throw new CalculationError('WHEEL_LEVEL_COST','WHEEL_LEVEL_COST: purchased level exceeds lifetime rotations.')
 return advanceGuide(next)
}
