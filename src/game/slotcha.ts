import { validatePrice, priceCosts } from './prices'
import { canAfford } from './costs'
import { minus } from './numbers'
import { UPGRADE } from '../content/upgradeIds'
import { SLOTCHA, SLOTCHA_BASES, SLOTCHA_TYPES, SLOTCHA_QUALITY, SLOTCHA_PURITY, SLOTCHA_DEFINITIONS } from '../content/slotcha'
import { createSlot } from './entities'
import { RuleRejection, CalculationError } from './errors'
import { notifyOwned } from './notifications'
import { rollWeighted, rolledValue } from './weightedWheel'
import type { GameState } from './types'
import type { SlotchaRoll } from './slotchaTypes'
import { validateSlotcha } from './slotchaValidation'
export const SLOTCHA_DURATION = 12000
export function generateSlotcha(id: number, now: number, random: () => number): SlotchaRoll {
  const type = rollWeighted(SLOTCHA_TYPES, random)
  return { version: 1, id, startedAt: now, stageMs: SLOTCHA.stageMs, cooldownMs: SLOTCHA.cooldownMs, type, quality: rollWeighted(SLOTCHA_QUALITY, random), purity: rollWeighted(SLOTCHA_PURITY, random), base: rollWeighted(SLOTCHA_BASES[rolledValue(type)], random) }
}
export function createRolledSlot(id: string, roll: SlotchaRoll) {
  return { ...createSlot(id, SLOTCHA_DEFINITIONS[rolledValue(roll.type)]), baseValue: rolledValue(roll.base), quality: rolledValue(roll.quality), purity: rolledValue(roll.purity) }
}
export function acceptSlotcha(state: GameState, now: number, random: () => number): GameState {
  if (!state.upgrades[UPGRADE.spinningForSlots]) throw new RuleRejection('Unlock Spinning for Slots first.')
  if (state.slotcha.pending) throw new RuleRejection('A slot roll is already running.')
  if (!Number.isFinite(now) || now < 0 || state.slotcha.accepted >= Number.MAX_SAFE_INTEGER - 1) throw new CalculationError('SLOTCHA_INPUT', 'Cannot start this slot roll safely.')
  if (now < state.slotcha.readyAt) throw new RuleRejection('Wait for the next slot roll.')
  if (state.slots.length >= 256 || state.nextSlot >= 999999) throw new RuleRejection('The prototype inventory limit has been reached.')
  validatePrice(SLOTCHA.price)
  const costs = priceCosts(SLOTCHA.price)
  if (!canAfford(state, costs)) throw new RuleRejection('You cannot afford this slot roll.')
  // Quote and frozen result commit together; current test price is explicitly Free.
  return { ...state, pies: minus(state.pies, costs.pies ?? '0'), rotations: minus(state.rotations, costs.rotations ?? '0'), revision: state.revision + 1, slotcha: { ...state.slotcha, accepted: state.slotcha.accepted + 1, pending: generateSlotcha(state.slotcha.accepted + 1, now, random) } }
}
export function settleSlotcha(state: GameState, elapsed: number): GameState {
  const roll = state.slotcha.pending
  if (!roll || !Number.isFinite(elapsed) || elapsed < SLOTCHA_DURATION) return state
  validateSlotcha(state.slotcha)
  const next = structuredClone(state), slot = createRolledSlot('s' + next.nextSlot++, roll)
  if (next.slots.length >= 256) throw new CalculationError('SLOTCHA_CAPACITY', 'The reserved inventory position is missing.')
  next.slots.push(slot); next.inventory.push(slot.id); notifyOwned(next, [slot.id], [])
  next.slotcha = { ...next.slotcha, pending: null, settled: roll.id, readyAt: roll.cooldownMs ? roll.startedAt + SLOTCHA_DURATION + roll.cooldownMs : 0, lastSlotId: slot.id }
  next.revision++
  return next
}
