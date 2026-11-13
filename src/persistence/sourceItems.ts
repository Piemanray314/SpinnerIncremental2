import {readWheelchaStats} from './wheelchaCodec'
import {wheelPaymentRevision} from '../game/wheelPayments'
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
      requireCheck(source.version>=28||w.x===undefined,'SAVE_NEWER','Older wheel formats cannot contain Wheelcha stats.')
      requireCheck(source.version>=29||!(Number(w.q)>20||Number(w.u)>20||(Array.isArray(w.x)&&Number(w.x[2])>100)),'SAVE_NEWER','These wheel ratings require a newer save schema.')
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
          (!beforeProtection && (w.p === 5 || source.version>=19 && w.p === 6)),
        'FRAME_SCHEMA',
        'Invalid wheel price revision.',
      )
      const h = beforeCombos ? null : list(w.h, 2, (x) => x)
      requireCheck(!h || h.length === 2, 'COMBO_HISTORY', 'Invalid owned wheel combo tuple.')
      return {
        ...(w.x===undefined?{}:{wheelcha:readWheelchaStats(w.x)}),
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
        priceRevision: wheelPaymentRevision(Number(w.p)),
        quality: legacy ? 1 : number(w.q),
        purity: legacy ? 1 : number(w.u),
      } as WheelInstance
    }),
  }
}
