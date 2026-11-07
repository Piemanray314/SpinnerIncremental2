import type { Amount } from './numbers'
export const SLOTCHA_KINDS = ['pies', 'rotations', 'addition', 'multiplier'] as const
export type SlotchaKind = typeof SLOTCHA_KINDS[number]
export interface WeightedEntry<T> { readonly value: T; readonly weight: number }
export interface WeightedRoll<T> { entries: WeightedEntry<T>[]; index: number; from: number; travel: number; to: number }
export interface SlotchaRoll {
  version: 1; id: number; startedAt: number; stageMs: 3000; cooldownMs: number
  type: WeightedRoll<SlotchaKind>; quality: WeightedRoll<number>; purity: WeightedRoll<number>; base: WeightedRoll<Amount>
}
export interface SlotchaState { accepted: number; settled: number; pending: SlotchaRoll | null; readyAt: number; lastSlotId: string | null }
export const freshSlotcha = (): SlotchaState => ({ accepted: 0, settled: 0, pending: null, readyAt: 0, lastSlotId: null })
