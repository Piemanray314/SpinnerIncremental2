import { ConfigurationError } from '../game/errors'
import { amount, decimal } from '../game/numbers'
import type { SlotchaKind, WeightedEntry } from '../game/slotchaTypes'

// Owner-approved testing mode. The intended 60-second cooldown is disabled.
export const SLOTCHA = Object.freeze({ stageMs: 3000 as const, pauseMs: 1000 as const, cooldownMs: 60000, intendedCooldownMs: 60000, firstPrice: Object.freeze({ free: true as const }), qualityMaximum: 5, purityMaximum: 5 })
export const SLOTCHA_GIFT_BASES: Readonly<Record<Exclude<SlotchaKind,'scraps'>, string>> = Object.freeze({ pies:'2.5', rotations:'1.5', addition:'3', multiplier:'1.8' })
export const SLOTCHA_DEFINITIONS: Readonly<Record<SlotchaKind, string>> = { pies: 'pie1', rotations: 'rotation', addition: 'add2', multiplier: 'times2', scraps:'scrap' }
export const SLOTCHA_TYPES: readonly WeightedEntry<SlotchaKind>[] = Object.freeze([
  { value: 'pies', weight: 5 }, { value: 'rotations', weight: 1 }, { value: 'addition', weight: 3 }, { value: 'multiplier', weight: 2 },
])
export function ratingEntries(maximum: number,minimum=1,ratio=2): WeightedEntry<number>[] {
  if (!Number.isInteger(maximum) || maximum < 1 || maximum > 20 || !Number.isInteger(minimum) || minimum<1 || minimum>maximum || !Number.isFinite(ratio) || ratio<.5 || ratio>2) throw new ConfigurationError('SLOTCHA_RATING_LIMIT', 'Slotcha rating maximum must be 1..20.')
  return Array.from({ length: maximum-minimum+1 }, (_, i) => ({ value: i + minimum, weight: decimal(ratio).pow(maximum-minimum-i).toNumber() }))
}
// Independent tables: later quality/purity upgrades can transform their own weights.
export const SLOTCHA_QUALITY: readonly WeightedEntry<number>[] = Object.freeze(ratingEntries(SLOTCHA.qualityMaximum))
export const SLOTCHA_PURITY: readonly WeightedEntry<number>[] = Object.freeze(ratingEntries(SLOTCHA.purityMaximum))
const range = (start: string, step: string) => Object.freeze(Array.from({ length: 10 }, (_, i) => ({ value: amount(decimal(start).plus(decimal(step).times(i))), weight: 1 })))
export const SLOTCHA_BASES: Readonly<Record<SlotchaKind, readonly WeightedEntry<string>[]>> = Object.freeze({ pies: range('1', '1'), rotations: range('0.1', '0.1'), addition: range('0.5', '0.5'), multiplier: range('1.6', '0.1'), scraps:Object.freeze(['0.015','0.02','0.025'].map(value=>({value,weight:1}))) })
