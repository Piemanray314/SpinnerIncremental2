import { legacySlotBase } from './legacyItemBase'
import { freshCombo } from '../game/combos'
import { SLOT_COLORS } from '../content/slotColors'
import type { SlotInstance, WheelInstance } from '../game/types'
import { SaveProblem, requireCheck } from './errors'
import { boolean, choice, list, number, object, text } from './fields'
import { decodeAmount } from './amountCodec'
import type { sourceFormat } from './sourceFormats'
// Frozen wire-to-owned-object readers. Preserving transitions run afterwards;
// the current catalog validator still checks the resulting complete state.
export function readSourceItems(
  r: Record<string, unknown>,
  source: ReturnType<typeof sourceFormat>,
) {
  const { previous, legacy, beforeProtection, beforeCombos } = source
  return {
    slots: list(r.slots, 256, (rawSlot) => {
      const s = object(rawSlot)
      return {
        scrapProtected: beforeProtection ? false : boolean(s.z),
        id: text(s.i),
        definitionId: text(s.d),
        name: text(s.n),
        level: number(s.l),
        tier: number(s.t),
        baseValue: previous ? legacySlotBase(text(s.d)) : decodeAmount(s.b),
        quality: legacy ? 1 : number(s.q),
        purity: legacy ? 1 : number(s.p),
        color: choice(s.c, Object.keys(SLOT_COLORS) as SlotInstance['color'][]),
      }
    }),
    wheels: list(r.wheels, 64, (rawWheel) => {
      const w = object(rawWheel)
      if (typeof w.p === 'number' && (w.p > 6 || (beforeProtection && w.p > 4)))
        throw new SaveProblem(
          'SAVE_NEWER',
          'This wheel payment needs a newer version of the game. Original records were preserved.',
        )
      requireCheck(
        w.p === 1 ||
          w.p === 2 ||
          (!legacy && w.p === 3) ||
          (!beforeCombos && w.p === 4) ||
          (!beforeProtection && (w.p === 5 || source.version===19 && w.p === 6)),
        'FRAME_SCHEMA',
        'Invalid wheel price revision.',
      )
      const h = beforeCombos ? null : list(w.h, 2, (x) => x)
      requireCheck(!h || h.length === 2, 'COMBO_HISTORY', 'Invalid owned wheel combo tuple.')
      return {
        scrapProtected: beforeProtection ? false : boolean(w.z),
        combo: h
          ? {
              color:
                h[0] === null
                  ? null
                  : choice(h[0], Object.keys(SLOT_COLORS) as SlotInstance['color'][]),
              count: number(h[1]),
            }
          : freshCombo(),
        id: text(w.i),
        definitionId: text(w.d),
        name: text(w.n),
        level: number(w.l),
        slots: list(w.s, 10000, (id) => (id === null ? null : text(id))),
        angle: number(w.a),
        lastUpgradeCost: decodeAmount(w.c),
        priceRevision:
          w.p === 1
            ? 'wheel-1'
            : w.p === 2
              ? 'wheel-2'
              : w.p === 3
                ? 'wheel-3'
                : w.p === 4
                  ? 'wheel-4'
                  : w.p===5?'wheel-5':'wheel-6',
        quality: legacy ? 1 : number(w.q),
        purity: legacy ? 1 : number(w.u),
      } as WheelInstance
    }),
  }
}
