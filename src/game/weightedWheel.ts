import { CalculationError, requireConfiguration } from './errors'
import { normalize, travelToAngle } from './geometry'
import type { WeightedEntry, WeightedRoll } from './slotchaTypes'

function weightTotal<T>(entries: readonly WeightedEntry<T>[]) {
  requireConfiguration(entries.length > 0 && entries.length <= 20 && entries.every(e => Number.isFinite(e.weight) && e.weight > 0 && e.weight <= Number.MAX_SAFE_INTEGER), 'SLOTCHA_WEIGHTS', 'Weights must be positive finite bounded numbers.')
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0)
  requireConfiguration(Number.isFinite(total) && total > 0 && total <= Number.MAX_SAFE_INTEGER, 'SLOTCHA_WEIGHTS', 'Unsafe weight total.')
  return total
}
export function weightedDistribution<T>(entries: readonly WeightedEntry<T>[]) {
  const total=weightTotal(entries)
  let cursor = 0
  const sectors=entries.map(entry => { const start = cursor / total * 360; cursor += entry.weight; return { ...entry, start, end: cursor / total * 360 } })
  return {sectors,total}
}
export const weightedSectors=<T>(entries:readonly WeightedEntry<T>[])=>weightedDistribution(entries).sectors
function indexAt<T>(entries:readonly WeightedEntry<T>[],total:number,pointer:number):number{
 let cursor=0
 for(let index=0;index<entries.length;index++){cursor+=entries[index].weight;if(pointer<cursor/total*360||index===entries.length-1)return index}
 return entries.length-1
}
export function weightedIndex<T>(entries:readonly WeightedEntry<T>[],angle:number):number{
 if(!Number.isFinite(angle))throw new CalculationError('SLOTCHA_ANGLE','Invalid weighted-wheel angle.')
 return indexAt(entries,weightTotal(entries),normalize(angle))
}
export function uniformSample(random: () => number): number {
  const sample=random()
  if (!Number.isFinite(sample) || sample<0 || sample>=1) throw new CalculationError('RANDOM_SAMPLE','Random sample out of range.')
  return sample
}
export function weightedChoice<T>(entries:readonly WeightedEntry<T>[],random:()=>number):T {
  const total=weightTotal(entries) // Validate before sampling; choices do not normalize an already-positive sample angle.
  return entries[indexAt(entries,total,uniformSample(random)*360)].value
}
export function rollWeighted<T>(entries: readonly WeightedEntry<T>[], random: () => number): WeightedRoll<T> {
  const sample = uniformSample(random)
  const travel = travelToAngle(0, sample * 360, 3)
  return { entries: entries.map(e => ({ ...e })), index: weightedIndex(entries, -travel.to), ...travel }
}
export const rolledValue = <T>(roll: WeightedRoll<T>): T => roll.entries[roll.index].value
