import {advanceGuide} from './guide'
import {nextRevision} from './revision'
import { UPGRADE } from '../content/upgradeIds'
import { canAfford } from './costs'
import { CalculationError, RuleRejection } from './errors'
import { minus } from './numbers'
import { notifyOwned } from './notifications'
import { priceCosts, validatePrice } from './prices'
import { createRolledSlot, generateSlotcha,generateCurrentSlotcha,generateMuffinSlotcha, generateNamedSlotcha } from './slotcha'
import { slotchaRerollPrice } from './slotchaPricing'
import { validateSlotcha } from './slotchaValidation'
import type { GameState } from './types'
export function rerollSlotcha(state: GameState, now:number, random:()=>number):GameState {
  if(state.prestige.animation)throw new RuleRejection('Feeding is in progress.')
  validateSlotcha(state.slotcha)
  const offer = state.slotcha.offer
  if (!offer || (offer.version !== 4&&offer.version !== 5&&offer.version!==6&&offer.version!==7&&offer.version!==8) || !state.upgrades[UPGRADE.spinningForSlots]) throw new RuleRejection('Finish a slot roll before rerolling.')
  if (now < state.slotcha.readyAt) throw new RuleRejection('Wait for the next slot roll.')
  if (!Number.isFinite(now) || now < 0 || offer.attempt >= Number.MAX_SAFE_INTEGER - 1) throw new CalculationError('SLOTCHA_INPUT', 'Cannot reroll safely.')
  const price=slotchaRerollPrice(offer.attempt); validatePrice(price)
  if (!canAfford(state,priceCosts(price))) throw new RuleRejection('You cannot afford this reroll.')
  const generated=offer.version===8?generateNamedSlotcha(offer.id,now,random,state.upgrades,offer.rules.normalPriceIndex,offer.cooldownMs,offer.rules.bargainLevel):offer.version===7?generateMuffinSlotcha(offer.id,now,random,state.upgrades,offer.rules.normalPriceIndex,offer.cooldownMs,offer.rules.bargainLevel):offer.version===6?generateCurrentSlotcha(offer.id,now,random,state.upgrades,offer.rules.bargainLevel):{...generateSlotcha(offer.id,now,random),version:offer.version}
  const pending={...generated,attempt:offer.attempt+1,paidScraps:price.scraps!,paidRotations:offer.paidRotations}
  return { ...state, revision:nextRevision(state.revision), scraps:minus(state.scraps,price.scraps!), slotcha:{...state.slotcha,offer:null,pending} }
}
export function claimSlotcha(state:GameState,now:number):GameState {
  validateSlotcha(state.slotcha)
  const offer=state.slotcha.offer
  if (!offer || (offer.version !== 4&&offer.version !== 5&&offer.version!==6&&offer.version!==7&&offer.version!==8) || !state.upgrades[UPGRADE.spinningForSlots]) throw new RuleRejection('Finish a slot roll before claiming.')
  if (!Number.isFinite(now) || now < 0) throw new CalculationError('SLOTCHA_INPUT','Invalid claim time.')
  if (state.slots.length >= 256 || state.nextSlot >= 999999) throw new CalculationError('SLOTCHA_CAPACITY','The reserved inventory position is missing.')
  const next=structuredClone(state),slot=createRolledSlot('s'+next.nextSlot++,offer)
  next.slots.push(slot);next.inventory.push(slot.id);notifyOwned(next,[slot.id],[])
  next.slotcha={...next.slotcha,offer:null,settled:offer.id,lastSlotId:slot.id,readyAt:offer.cooldownMs?now+offer.cooldownMs:0}
  next.revision=nextRevision(next.revision)
  return advanceGuide(next)
}
