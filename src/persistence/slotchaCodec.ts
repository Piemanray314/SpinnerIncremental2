import { freshSlotcha } from '../game/slotchaTypes'
import { SLOTCHA_KINDS } from '../game/slotchaTypes'
import type { SlotchaState, WeightedRoll } from '../game/slotchaTypes'
import { object, number, text, choice, list, tuple } from './fields'
import { encodeAmount, decodeAmount } from './amountCodec'
import type { StoredAmount } from './amountCodec'
import { SaveProblem } from './errors'
interface StoredRoll<T> { e: [T, number][]; i: number; a: [number, number, number] }
export interface StoredSlotcha {
  accepted: number; settled: number; readyAt: number; lastSlotId: string | null
  pending: null | { v: 1; i: number; t: number; d: number; c: number; type: StoredRoll<string>; quality: StoredRoll<number>; purity: StoredRoll<number>; base: StoredRoll<StoredAmount> }
}
function encodeRoll<T, U>(roll: WeightedRoll<T>, encode: (value: T) => U): StoredRoll<U> { return { e: roll.entries.map(e => [encode(e.value), e.weight]), i: roll.index, a: [roll.from, roll.travel, roll.to] } }
function readRoll<T>(raw: unknown, read: (raw: unknown) => T): WeightedRoll<T> {
  const r = object(raw), a = tuple(r.a, 3)
  return { entries: list(r.e, 20, entry => { const [value, weight] = tuple(entry, 2); return { value: read(value), weight: number(weight) } }), index: number(r.i), from: number(a[0]), travel: number(a[1]), to: number(a[2]) }
}
export function encodeSlotcha(state: SlotchaState): StoredSlotcha {
  const r = state.pending
  return { accepted: state.accepted, settled: state.settled, readyAt: state.readyAt, lastSlotId: state.lastSlotId, pending: r && { v: 1, i: r.id, t: r.startedAt, d: r.stageMs, c: r.cooldownMs, type: encodeRoll(r.type, value => value), quality: encodeRoll(r.quality, value => value), purity: encodeRoll(r.purity, value => value), base: encodeRoll(r.base, encodeAmount) } }
}
export function readSlotcha(raw: unknown): SlotchaState {
  const s = object(raw), r = s.pending === null ? null : object(s.pending)
  if (r && typeof r.v === 'number' && r.v > 1) throw new SaveProblem('SAVE_NEWER', 'This slot roll needs a newer version of the game. It has been left untouched.')
  if (r && (r.v !== 1 || r.d !== 3000)) throw new SaveProblem('SLOTCHA_SNAPSHOT', 'Unsupported saved slot roll.')
  return { ...freshSlotcha(), accepted: number(s.accepted), settled: number(s.settled), readyAt: number(s.readyAt), lastSlotId: s.lastSlotId === null ? null : text(s.lastSlotId), pending: r && { version: 1, id: number(r.i), startedAt: number(r.t), stageMs: 3000, cooldownMs: number(r.c), type: readRoll(r.type, value => choice(value, SLOTCHA_KINDS)), quality: readRoll(r.quality, number), purity: readRoll(r.purity, number), base: readRoll(r.base, decodeAmount) } }
}
