import {canPrestigeSlot,slotLevelQuote,slotPrestigeQuote} from './costs'
import {getSlot,slotDefinition} from './entities'
import {ConfigurationError,NumericRangeError,RuleRejection} from './errors'
import {spinEditProblem} from './actionRules'
import {validatePrice} from './prices'
import {amount,minus} from './numbers'
import {advanceGuide} from './guide'
import {nextRevision} from './revision'
import {CURRENCIES} from './types'
import type {Action,GameState,SlotInstance} from './types'
type Purchase=Extract<Action,{type:'upgrade-slot'|'prestige-slot'}>
function preparePurchase(state:GameState,action:Purchase,slot=getSlot(state,action.slotId)){
 if(state.prestige.animation)throw new RuleRejection('Feeding is in progress.')
 const edit=spinEditProblem(state,action);if(edit)throw new RuleRejection(edit)
 if(slotDefinition(slot).levelRule==='none')throw new RuleRejection('This slot has no defined level effect.')
 if(action.type==='upgrade-slot'&&canPrestigeSlot(slot))throw new RuleRejection('Prestige this slot before buying more levels.')
 const quote=action.type==='prestige-slot'?slotPrestigeQuote(state,slot):slotLevelQuote(state,slot,action.mode??1)
 if(quote.unavailable==='configuration')throw new ConfigurationError(quote.problem!.checkId,quote.problem!.detail)
 if(quote.unavailable==='numeric')throw new NumericRangeError()
 if(!quote.count)throw new RuleRejection(quote.capped?'Maximum level reached.':'You cannot afford this purchase.')
 validatePrice(quote.free?{free:true}:quote.costs)
 // This private quote was computed from this exact state immediately above.
 const next={...state,wheelScrapUnlocked:state.wheelScrapUnlocked||state.wheels.length>=4,revision:nextRevision(state.revision)}
 for(const currency of Object.keys(quote.costs) as (typeof CURRENCIES)[number][]){next[currency]=minus(next[currency],quote.costs[currency]!);amount(next[currency])}
 return {next,slot:{...slot,level:quote.to}}
}
export function purchaseSlot(state:GameState,action:Purchase):GameState{
 const plan=preparePurchase(state,action)
 return advanceGuide({...plan.next,slots:state.slots.map(slot=>slot.id===plan.slot.id?plan.slot:slot)})
}
// One private automatic batch; intermediate mutable array ownership never escapes.
// The final result shares all untouched owned instances with the original.
export function slotPurchaseBatch(initial:GameState){
 const positions=new Map(initial.slots.map((slot,index)=>[slot.id,index]))
 let current=initial,copied=false,finished=false
 const slot=(id:string):SlotInstance=>{const position=positions.get(id);if(position===undefined)return getSlot(current,id);return current.slots[position]}
 return {slot,purchase:(action:Purchase)=>{
  if(finished)throw new ConfigurationError('PURCHASE_BATCH_CLOSED','An automatic purchase batch is already complete.')
  const plan=preparePurchase(current,action,slot(action.slotId)),position=positions.get(action.slotId)!
  const slots=copied?current.slots:[...current.slots]
  const previous=slots[position];slots[position]=plan.slot
  try{current=advanceGuide({...plan.next,slots});copied=true}
  catch(error){slots[position]=previous;throw error}
 },finish:()=>{finished=true;return current}}
}
