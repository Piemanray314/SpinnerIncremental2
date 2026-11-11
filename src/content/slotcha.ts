import {immutable} from './immutable'
import { ConfigurationError } from '../game/errors'
import { amount, decimal } from '../game/numbers'
import type { SlotchaKind, WeightedEntry } from '../game/slotchaTypes'

// New-roll cooldown is selected by the free/feed policy and frozen on acceptance.
export const SLOTCHA = Object.freeze({ stageMs: 3000 as const, pauseMs: 1000 as const, cooldownMs: 60000, firstPrice: Object.freeze({ free: true as const }), qualityMaximum: 5, purityMaximum: 5 })
export const SLOTCHA_GIFT_BASES: Readonly<Record<Exclude<SlotchaKind,'scraps'>, string>> = Object.freeze({ pies:'2.5', rotations:'1.5', addition:'3', multiplier:'1.8' })
export const SLOTCHA_DEFINITIONS: Readonly<Record<SlotchaKind, string>> = { pies: 'pie1', rotations: 'rotation', addition: 'add2', multiplier: 'times2', scraps:'scrap' }
export const SLOTCHA_TYPES: readonly WeightedEntry<SlotchaKind>[] = Object.freeze([
  { value: 'pies', weight: 5 }, { value: 'rotations', weight: 1 }, { value: 'addition', weight: 3 }, { value: 'multiplier', weight: 2 },
])
const ratingTables=new Map<string,readonly WeightedEntry<number>[]>()
export function ratingEntries(maximum: number,minimum=1,ratio=2): readonly WeightedEntry<number>[] {
  if (!Number.isInteger(maximum) || maximum < 1 || maximum > 20 || !Number.isInteger(minimum) || minimum<1 || minimum>maximum || !Number.isFinite(ratio) || ratio<.5 || ratio>2) throw new ConfigurationError('SLOTCHA_RATING_LIMIT', 'Slotcha rating maximum must be 1..20.')
  const key=maximum+':'+minimum+':'+ratio,cached=ratingTables.get(key);if(cached)return cached
  const entries=immutable(Array.from({ length: maximum-minimum+1 }, (_, i) => ({ value: i + minimum, weight: decimal(ratio).pow(maximum-minimum-i).toNumber() })))
  if(ratingTables.size>=256)ratingTables.delete(ratingTables.keys().next().value!)
  ratingTables.set(key,entries);return entries
}
// Independent tables: later quality/purity upgrades can transform their own weights.
export const SLOTCHA_QUALITY: readonly WeightedEntry<number>[] = immutable(ratingEntries(SLOTCHA.qualityMaximum).map(e=>({...e})))
export const SLOTCHA_PURITY: readonly WeightedEntry<number>[] = immutable(ratingEntries(SLOTCHA.purityMaximum).map(e=>({...e})))
const range = (start: string, step: string) => Object.freeze(Array.from({ length: 10 }, (_, i) => ({ value: amount(decimal(start).plus(decimal(step).times(i))), weight: 1 })))
export const SLOTCHA_BASES: Readonly<Record<SlotchaKind, readonly WeightedEntry<string>[]>> = Object.freeze({ pies: range('1', '1'), rotations: range('0.1', '0.1'), addition: range('0.5', '0.5'), multiplier: range('1.6', '0.1'), scraps:Object.freeze(['0.015','0.02','0.025'].map(value=>({value,weight:1}))) })

immutable(SLOTCHA_TYPES);immutable(SLOTCHA_BASES);immutable(SLOTCHA_DEFINITIONS)
