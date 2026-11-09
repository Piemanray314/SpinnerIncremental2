import { SLOTCHA_GIFT_BASES, SLOTCHA_DEFINITIONS } from '../content/slotcha'
import { SLOT_COLOR_WEIGHTS, SLOT_COLOR_WORDS } from '../content/slotNames'
import { UPGRADE } from '../content/upgradeIds'
import { createSlot } from './entities'
import { RuleRejection } from './errors'
import { notifyOwned } from './notifications'
import { LEGACY_SLOTCHA_KINDS } from './slotchaTypes'
import { namedSlotName, rollSlotNameAdjectives } from './slotNames'
import { weightedChoice, uniformSample } from './weightedWheel'
import type { GameState } from './types'
export const slotchaReserved = (state: GameState) => Number(!!(state.slotcha.pending || state.slotcha.offer))
export const slotchaGiftFits = (state: GameState) => state.slots.length + slotchaReserved(state) + 4 <= 256 && state.nextSlot + slotchaReserved(state) + 4 <= 999999
// Mutates only a private transaction draft; the caller commits its one revision.
export function grantSlotchaGift(draft: GameState, random: () => number): void {
  if (!draft.upgrades[UPGRADE.spinningForSlots] || draft.slotcha.giftGranted) throw new RuleRejection('The Slotcha gift is not available.')
  if (!slotchaGiftFits(draft)) throw new RuleRejection('Make room for four gift slots in your inventory.')
  const slots = LEGACY_SLOTCHA_KINDS.map(kind => {
    const color = weightedChoice(SLOT_COLOR_WEIGHTS, random)
    const word = Math.floor(uniformSample(random) * SLOT_COLOR_WORDS[color].length)
    const baseValue = SLOTCHA_GIFT_BASES[kind]
    return { ...createSlot('s' + draft.nextSlot++, SLOTCHA_DEFINITIONS[kind]), baseValue, color,
      name: namedSlotName(1, 1, baseValue, color, word, kind, rollSlotNameAdjectives(random)) }
  })
  draft.slots.push(...slots); draft.inventory.push(...slots.map(slot => slot.id))
  notifyOwned(draft, slots.map(slot => slot.id), [])
  draft.slotcha.giftGranted = true
}
