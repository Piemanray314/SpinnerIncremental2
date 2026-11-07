import { CalculationError, requireConfiguration } from './errors'
import { normalize, travelToAngle } from './geometry'
import type { WeightedEntry, WeightedRoll } from './slotchaTypes'

export function weightedSectors<T>(entries: readonly WeightedEntry<T>[]) {
  requireConfiguration(entries.length > 0 && entries.length <= 20 && entries.every(e => Number.isFinite(e.weight) && e.weight > 0 && e.weight <= Number.MAX_SAFE_INTEGER), 'SLOTCHA_WEIGHTS', 'Weights must be positive finite bounded numbers.')
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0)
  requireConfiguration(Number.isFinite(total) && total > 0 && total <= Number.MAX_SAFE_INTEGER, 'SLOTCHA_WEIGHTS', 'Unsafe weight total.')
  let cursor = 0
  return entries.map(entry => { const start = cursor / total * 360; cursor += entry.weight; return { ...entry, start, end: cursor / total * 360 } })
}
export function weightedIndex<T>(entries: readonly WeightedEntry<T>[], angle: number): number {
  if (!Number.isFinite(angle)) throw new CalculationError('SLOTCHA_ANGLE', 'Invalid weighted-wheel angle.')
  const sectors = weightedSectors(entries), pointer = normalize(angle)
  return sectors.findIndex((sector, index) => pointer < sector.end || index === sectors.length - 1)
}
export function uniformSample(random: () => number): number {
  const sample=random()
  if (!Number.isFinite(sample) || sample<0 || sample>=1) throw new CalculationError('RANDOM_SAMPLE','Random sample out of range.')
  return sample
}
export function weightedChoice<T>(entries:readonly WeightedEntry<T>[],random:()=>number):T {
  const sectors=weightedSectors(entries),angle=uniformSample(random)*360
  return sectors.find((sector,index)=>angle<sector.end||index===sectors.length-1)!.value
}
export function rollWeighted<T>(entries: readonly WeightedEntry<T>[], random: () => number): WeightedRoll<T> {
  const sample = uniformSample(random)
  const travel = travelToAngle(0, sample * 360, 3)
  return { entries: entries.map(e => ({ ...e })), index: weightedIndex(entries, -travel.to), ...travel }
}
export const rolledValue = <T>(roll: WeightedRoll<T>): T => roll.entries[roll.index].value
