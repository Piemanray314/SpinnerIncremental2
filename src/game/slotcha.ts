import {nextRevision} from './revision'
import { slotchaPrice, acceptedSlotchaPayment,currentSlotchaPayment } from './slotchaPricing'
import { SLOT_COLOR_WEIGHTS, SLOT_COLOR_WORDS } from '../content/slotNames'
import { generatedSlotName } from './slotNames'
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
  return roll.version===1 ? slot : {...slot,color:roll.color,name:generatedSlotName(quality,purity,baseValue,roll.color,roll.wordIndex,kind)}
}
export function acceptSlotcha(state: GameState, now: number, random: () => number): GameState {
  if (!state.upgrades[UPGRADE.spinningForSlots]) throw new RuleRejection('Unlock Spinning for Slots first.')
  if (state.slotcha.pending) throw new RuleRejection('A slot roll is already running.')
  if (state.slotcha.offer) throw new RuleRejection('Claim or reroll your current slot first.')
  if (!Number.isFinite(now) || now < 0 || state.slotcha.accepted >= Number.MAX_SAFE_INTEGER - 1) throw new CalculationError('SLOTCHA_INPUT', 'Cannot start this slot roll safely.')
  if (now < state.slotcha.readyAt) throw new RuleRejection('Wait for the next slot roll.')
  if (state.slots.length >= 256 || state.nextSlot >= 999999) throw new RuleRejection('The prototype inventory limit has been reached.')
  const price=slotchaPrice(state.slotcha.accepted)
  validatePrice(price)
  const costs = priceCosts(price)
  if (!canAfford(state, costs)) throw new RuleRejection('You cannot afford this slot roll.')
  // Quote and frozen result commit together; the first roll is explicitly Free; subsequent prices are paid once.
  return { ...state, pies: minus(state.pies, costs.pies ?? '0'), rotations: minus(state.rotations, costs.rotations ?? '0'), scraps: minus(state.scraps,costs.scraps??'0'), revision: nextRevision(state.revision), slotcha: { ...state.slotcha, accepted: state.slotcha.accepted + 1, pending: { ...generateSlotcha(state.slotcha.accepted + 1, now, random), version:5, paidRotations:currentSlotchaPayment(state.slotcha.accepted+1), attempt:0, paidScraps:'0' } } }
}
export function settleSlotcha(state: GameState, elapsed: number): GameState {
  const roll = state.slotcha.pending
  if (!roll || !Number.isFinite(elapsed) || elapsed < slotchaDuration(roll)) return state
  validateSlotcha(state.slotcha)
  if ((roll.version === 4||roll.version === 5)) return { ...state, revision: nextRevision(state.revision), slotcha: { ...state.slotcha, pending:null, offer:structuredClone(roll) } }
  const next = structuredClone(state), slot = createRolledSlot('s' + next.nextSlot++, roll)
  if (next.slots.length >= 256) throw new CalculationError('SLOTCHA_CAPACITY', 'The reserved inventory position is missing.')
  next.slots.push(slot); next.inventory.push(slot.id); notifyOwned(next, [slot.id], [])
  next.slotcha = { ...next.slotcha, pending: null, settled: roll.id, readyAt: roll.cooldownMs ? roll.startedAt + slotchaDuration(roll) + roll.cooldownMs : 0, lastSlotId: slot.id }
  next.revision=nextRevision(next.revision)
  return next
}
