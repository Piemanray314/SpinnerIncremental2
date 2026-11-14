import {createRolledSlot} from './slotcha'
import {scrapConfirmation} from './scrapping'
import {claimSlotcha,claimAndScrapSlotcha,rerollSlotcha} from './slotchaChoice'
import {slotCapacity} from './entities'
import {decimal} from './numbers'
import {hasSlotchaChoices} from './slotchaTypes'
import type {SlotchaFilter} from './automationSettings'
import type {GameState,SlotInstance} from './types'
export function matchesSlotchaFilter(slot:SlotInstance,f:SlotchaFilter):boolean{
 const within=(value:number,range:SlotchaFilter['capacity'])=>value>=range.minimum&&(range.maximum===null||value<=range.maximum)
 return (!f.color.enabled||slot.color===f.color.value)&&(!f.capacity.enabled||within(slotCapacity(slot),f.capacity))&&(!f.quality.enabled||within(slot.quality,f.quality))&&(!f.purity.enabled||within(slot.purity,f.purity))&&(!f.baseValue.enabled||decimal(slot.baseValue).gte(f.baseValue.minimum)&&(f.baseValue.maximum===null||decimal(slot.baseValue).lte(f.baseValue.maximum)))
}
// One decision per loaded automation batch; an unaffordable reroll keeps its offer.
export function automateSlotchaOffer(state:GameState,now:number,random:()=>number):GameState{
 const offer=state.slotcha.offer;if(!hasSlotchaChoices(offer))return state
 const filter=state.prestige.automation.slotchaFilter
 const slot=createRolledSlot('s'+state.nextSlot,offer)
 if(matchesSlotchaFilter(slot,filter))return claimSlotcha(state,now)
 if(offer.attempt<filter.attempts-1)return rerollSlotcha(state,now,random)
 if(filter.failure==='claim')return claimSlotcha(state,now)
 return claimAndScrapSlotcha(state,now,{offerId:offer.id,attempt:offer.attempt,startedAt:offer.startedAt,confirmedCount:scrapConfirmation({...state,slots:[...state.slots,slot]},'slot',slot.id).count})
}
