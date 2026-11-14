import {SAVE_LIMITS} from './limits'
import {hasSlotchaChoices} from './slotchaTypes'
import {economicDraft} from './draft'
import {advanceGuide} from './guide'
import {nextRevision} from './revision'
import { UPGRADE } from '../content/upgradeIds'
import { canAfford } from './costs'
import { CalculationError, RuleRejection } from './errors'
import { minus } from './numbers'
import { notifyOwned } from './notifications'
import { priceCosts, validatePrice } from './prices'
import { createRolledSlot, generateSlotcha,generateRetainedSlotchaV6,generateMuffinSlotcha, generateNamedSlotcha } from './slotcha'
import { slotchaRerollPrice } from './slotchaPricing'
import { validateSlotcha } from './slotchaValidation'
import {scrapItem,scrapConfirmation} from './scrapping'
import type { GameState } from './types'
export type SlotchaChoice='claim'|'reroll'|'scrap'
export interface SlotchaScrapRequest {offerId:number;attempt:number;startedAt:number;confirmedCount?:number}
export function rerollSlotcha(state: GameState, now:number, random:()=>number):GameState {
  if(state.prestige.animation)throw new RuleRejection('Feeding is in progress.')
  validateSlotcha(state.slotcha)
  const offer = state.slotcha.offer
  if (!offer || !hasSlotchaChoices(offer) || !state.upgrades[UPGRADE.spinningForSlots]) throw new RuleRejection('Finish a slot roll before rerolling.')
  if (now < state.slotcha.readyAt) throw new RuleRejection('Wait for the next slot roll.')
  if (!Number.isFinite(now) || now < 0 || offer.attempt >= Number.MAX_SAFE_INTEGER - 1) throw new CalculationError('SLOTCHA_INPUT', 'Cannot reroll safely.')
  const price=slotchaRerollPrice(offer.attempt); validatePrice(price)
  if (!canAfford(state,priceCosts(price))) throw new RuleRejection('You cannot afford this reroll.')
  const generated=offer.version===8?generateNamedSlotcha(offer.id,now,random,state.upgrades,offer.rules.normalPriceIndex,offer.cooldownMs,offer.rules.bargainLevel):offer.version===7?generateMuffinSlotcha(offer.id,now,random,state.upgrades,offer.rules.normalPriceIndex,offer.cooldownMs,offer.rules.bargainLevel):offer.version===6?generateRetainedSlotchaV6(offer.id,now,random,state.upgrades,offer.rules.bargainLevel):{...generateSlotcha(offer.id,now,random),version:offer.version}
  const pending={...generated,attempt:offer.attempt+1,paidScraps:price.scraps!,paidRotations:offer.paidRotations}
  return { ...state, revision:nextRevision(state.revision), scraps:minus(state.scraps,price.scraps!), slotcha:{...state.slotcha,offer:state.slotcha.instant?pending:null,pending:state.slotcha.instant?null:pending} }
}
export function claimSlotcha(state:GameState,now:number):GameState {
  return claimResult(state,now)
}
export function claimAndScrapSlotcha(state:GameState,now:number,request:SlotchaScrapRequest):GameState {
  const offer=state.slotcha.offer
  if(!hasSlotchaChoices(offer)||offer.id!==request.offerId||offer.attempt!==request.attempt||offer.startedAt!==request.startedAt)throw new RuleRejection('The slot roll changed. Review the result again.')
  return claimResult(state,now,request)
}
function claimResult(state:GameState,now:number,scrap?:SlotchaScrapRequest):GameState {
  validateSlotcha(state.slotcha)
  const offer=state.slotcha.offer
  if (!offer || !hasSlotchaChoices(offer) || !state.upgrades[UPGRADE.spinningForSlots]) throw new RuleRejection('Finish a slot roll before claiming.')
  if (!Number.isFinite(now) || now < 0) throw new CalculationError('SLOTCHA_INPUT','Invalid claim time.')
  if (state.slots.length >= SAVE_LIMITS.slots || state.nextSlot >= SAVE_LIMITS.nextSlot) throw new CalculationError('SLOTCHA_CAPACITY','The reserved inventory position is missing.')
  const next=economicDraft(state),slot=createRolledSlot('s'+next.nextSlot++,offer)
  next.slots.push(slot);next.inventory.push(slot.id);notifyOwned(next,[slot.id],[])
  next.slotcha={...next.slotcha,instant:false,offer:null,settled:offer.id,lastSlotId:slot.id,readyAt:offer.cooldownMs?now+offer.cooldownMs:0}
  if(scrap){
    if(next.confirmScrapping&&scrap.confirmedCount!==scrapConfirmation(next,'slot',slot.id).count)throw new RuleRejection('Your collection changed. Confirm before scrapping this result.')
    scrapItem(next,'slot',slot.id,scrap.confirmedCount)
  }
  next.revision=nextRevision(next.revision)
  return advanceGuide(next)
}
