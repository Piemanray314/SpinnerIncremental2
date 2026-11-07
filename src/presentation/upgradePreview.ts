import type { GameState } from '../game/types'
import { slotText } from './calculations'
import type { FormatOptions } from './numbers'

// Read-only preview through the same slot calculation/formatting as the details.
// This view never pays, grants, mutates ownership, or changes the committed level.
export function slotEffectAtLevel(state: GameState, slotId: string, level: number, options: FormatOptions = {}): string {
  const preview = { ...state, slots: state.slots.map(slot => slot.id === slotId ? { ...slot, level } : slot) }
  return slotText(preview, slotId, undefined, options)
}
