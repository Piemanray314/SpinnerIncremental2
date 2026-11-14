import {FEED_UNLOCK} from './featureGates'
import {SAVE_LIMITS} from './limits'
import {hasSlotchaChoices} from './slotchaTypes'
import {muffinSlotchaTypes,muffinSlotchaBases} from './slotchaRules'
import {currentSlotchaPrice,freeSlotchaRemaining,slotchaHasCooldown} from './slotchaPricing'
import {slotchaInputs,slotchaRatings,slotchaTypes} from './slotchaRules'
import {nextRevision} from './revision'
import { slotchaPrice, acceptedSlotchaPayment } from './slotchaPricing'
import { SLOT_COLOR_WEIGHTS, SLOT_COLOR_WORDS } from '../content/slotNames'
import { generatedSlotName, namedSlotName, rollSlotNameAdjectives } from './slotNames'
import { slotchaDuration } from './slotchaTiming'
import { validatePrice, priceCosts } from './prices'
import { canAfford } from './costs'
import { minus } from './numbers'
import { UPGRADE } from '../content/upgradeIds'
import { SLOTCHA, SLOTCHA_BASES, SLOTCHA_TYPES, SLOTCHA_QUALITY, SLOTCHA_PURITY, SLOTCHA_DEFINITIONS } from '../content/slotcha'
import { createSlot } from './entities'
import { RuleRejection, CalculationError } from './errors'
import { notifyOwned } from './notifications'
import { rollWeighted, rolledValue, weightedChoice, uniformSample } from './weightedWheel'
import type { GameState } from './types'
import type { SlotchaRoll } from './slotchaTypes'
import { validateSlotcha } from './slotchaValidation'
export function generateSlotcha(id: number, now: number, random: () => number): Extract<SlotchaRoll,{version:3}> {
  const type=rollWeighted(SLOTCHA_TYPES,random),quality=rollWeighted(SLOTCHA_QUALITY,random),purity=rollWeighted(SLOTCHA_PURITY,random)
  const base=rollWeighted(SLOTCHA_BASES[rolledValue(type)],random),color=weightedChoice(SLOT_COLOR_WEIGHTS,random)
  const wordIndex=Math.floor(uniformSample(random)*SLOT_COLOR_WORDS[color].length)
  return {version:3,paidRotations:acceptedSlotchaPayment(id),pauseMs:SLOTCHA.pauseMs,id,startedAt:now,stageMs:SLOTCHA.stageMs,cooldownMs:SLOTCHA.cooldownMs,type,quality,purity,base,color,wordIndex}
}
export function createRolledSlot(id: string, roll: SlotchaRoll) {
  const kind=rolledValue(roll.type),baseValue=rolledValue(roll.base),quality=rolledValue(roll.quality),purity=rolledValue(roll.purity)
  const slot={ ...createSlot(id,SLOTCHA_DEFINITIONS[kind]),baseValue,quality,purity }
  return roll.version===1 ? slot : {...slot,color:roll.color,name:roll.version===8?namedSlotName(quality,purity,baseValue,roll.color,roll.wordIndex,kind,roll.adjectives):generatedSlotName(quality,purity,baseValue,roll.color,roll.wordIndex,kind)}
}
export function acceptSlotcha(state: GameState, now: number, random: () => number,options:{devLocal?:boolean}={}): GameState {
  if(state.prestige.animation)throw new RuleRejection('Feeding is in progress.')
  if (!state.upgrades[UPGRADE.spinningForSlots]) throw new RuleRejection('Unlock Spinning for Slots first.')
  if (state.slotcha.pending) throw new RuleRejection('A slot roll is already running.')
  if (state.slotcha.offer) throw new RuleRejection('Claim or reroll your current slot first.')
  if (!Number.isFinite(now) || now < 0 || state.slotcha.accepted >= Number.MAX_SAFE_INTEGER - 1) throw new CalculationError('SLOTCHA_INPUT', 'Cannot start this slot roll safely.')
  const cooldown=!options.devLocal&&slotchaHasCooldown(state)
  if (cooldown && now < state.slotcha.readyAt) throw new RuleRejection('Wait for the next slot roll.')
  if (state.slots.length >= SAVE_LIMITS.slots || state.nextSlot >= SAVE_LIMITS.nextSlot) throw new RuleRejection('The prototype inventory limit has been reached.')
  const free=freeSlotchaRemaining(state)>0,price=currentSlotchaPrice(state)
  validatePrice(price)
  const costs = priceCosts(price)
  if (!canAfford(state, costs)) throw new RuleRejection('You cannot afford this slot roll.')
  // Quote and frozen result commit together; the first roll is explicitly Free; subsequent prices are paid once.
  return { ...state, pies: minus(state.pies, costs.pies ?? '0'), rotations: minus(state.rotations, costs.rotations ?? '0'), scraps: minus(state.scraps,costs.scraps??'0'), revision: nextRevision(state.revision), slotcha: { ...state.slotcha,instant:false,readyAt:cooldown?state.slotcha.readyAt:0,freeUsed:state.slotcha.freeUsed+Number(free),paidAttempts:state.slotcha.paidAttempts+Number(!free), accepted: state.slotcha.accepted + 1, pending:generateNamedSlotcha(state.slotcha.accepted+1,now,random,state.upgrades,free?0:state.slotcha.paidAttempts+1,cooldown?SLOTCHA.cooldownMs:0) } }
}
// Instant acquisition uses the same sampling/payment path; only presentation is skipped.
// The ordinary descriptor remains intact so result previews and claims are identical.
export function acceptInstantSlotcha(state:GameState,now:number,random:()=>number,options:{devLocal?:boolean}={}):GameState{
 if(state.prestige.feeds<FEED_UNLOCK.instantRoll)throw new RuleRejection('Complete three feeds to unlock Instant Roll.')
 const next=acceptSlotcha(state,now,random,options)
 return {...next,slotcha:{...next.slotcha,instant:true,pending:null,offer:next.slotcha.pending}}
}
export function settleSlotcha(state: GameState, elapsed: number): GameState {
  const roll = state.slotcha.pending
  if (!roll || !Number.isFinite(elapsed) || elapsed < slotchaDuration(roll)) return state
  validateSlotcha(state.slotcha)
  if (hasSlotchaChoices(roll)) return { ...state, revision: nextRevision(state.revision), slotcha: { ...state.slotcha, pending:null, offer:roll } }
  const next = structuredClone(state), slot = createRolledSlot('s' + next.nextSlot++, roll)
  if (next.slots.length >= SAVE_LIMITS.slots) throw new CalculationError('SLOTCHA_CAPACITY', 'The reserved inventory position is missing.')
  next.slots.push(slot); next.inventory.push(slot.id); notifyOwned(next, [slot.id], [])
  next.slotcha = { ...next.slotcha, pending: null, settled: roll.id, readyAt: roll.cooldownMs ? roll.startedAt + slotchaDuration(roll) + roll.cooldownMs : 0, lastSlotId: slot.id }
  next.revision=nextRevision(next.revision)
  return next
}

export function generateRetainedSlotchaV6(id:number,now:number,random:()=>number,upgrades:GameState['upgrades'],pricingLevel=upgrades[UPGRADE.bargain]):Extract<SlotchaRoll,{version:6}>{
 const rules={...slotchaInputs(upgrades),bargainLevel:pricingLevel}
 const type=rollWeighted(slotchaTypes(rules),random),quality=rollWeighted(slotchaRatings(rules,'quality'),random),purity=rollWeighted(slotchaRatings(rules,'purity'),random)
 const base=rollWeighted(SLOTCHA_BASES[rolledValue(type)],random),color=weightedChoice(SLOT_COLOR_WEIGHTS,random),wordIndex=Math.floor(uniformSample(random)*SLOT_COLOR_WORDS[color].length)
 return {version:6,rules,paidRotations:slotchaPrice(id-1,pricingLevel).rotations??'0',paidScraps:'0',attempt:0,pauseMs:SLOTCHA.pauseMs,id,startedAt:now,stageMs:SLOTCHA.stageMs,cooldownMs:SLOTCHA.cooldownMs,type,quality,purity,base,color,wordIndex}
}

export function generateMuffinSlotcha(id:number,now:number,random:()=>number,upgrades:GameState['upgrades'],normalPriceIndex:number,cooldownMs:number=SLOTCHA.cooldownMs,pricingLevel=upgrades[UPGRADE.bargain]):Extract<SlotchaRoll,{version:7}>{
 const rules={...slotchaInputs(upgrades),bargainLevel:pricingLevel,lemonLevel:upgrades[UPGRADE.lemonMuffin],fairness:upgrades[UPGRADE.fairnessMuffin]>0,normalPriceIndex}
 const type=rollWeighted(muffinSlotchaTypes(rules),random),quality=rollWeighted(slotchaRatings(rules,'quality'),random),purity=rollWeighted(slotchaRatings(rules,'purity'),random)
 const base=rollWeighted(muffinSlotchaBases(rolledValue(type),rules.lemonLevel),random),color=weightedChoice(SLOT_COLOR_WEIGHTS,random),wordIndex=Math.floor(uniformSample(random)*SLOT_COLOR_WORDS[color].length)
 return {version:7,rules,paidRotations:slotchaPrice(normalPriceIndex,pricingLevel).rotations??'0',paidScraps:'0',attempt:0,pauseMs:1000,id,startedAt:now,stageMs:3000,cooldownMs,type,quality,purity,base,color,wordIndex}
}

export function generateNamedSlotcha(...args:Parameters<typeof generateMuffinSlotcha>):Extract<SlotchaRoll,{version:8}> {
 const roll=generateMuffinSlotcha(...args)
 return {...roll,version:8,adjectives:rollSlotNameAdjectives(args[2])}
}
