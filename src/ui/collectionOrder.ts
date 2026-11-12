import { assertNever } from '../game/errors'
import { decimal } from '../game/numbers'
import { slotCapacity, wheelCapacity } from '../game/entities'
import type { GameState, SlotInstance, WheelInstance } from '../game/types'
import type { CollectionFilters } from './itemFilters'
export function orderCollection<T>(
  owned: readonly T[],
  visible: readonly T[],
  key: (item: T) => string | number,
  descending: boolean,
): T[] {
  const indices = new Map(owned.map((item, index) => [item, index]))
  return visible
    .map((item) => ({ item, index: indices.get(item)!, key: key(item) }))
    .sort((a, b) => {
      const value =
        typeof a.key === 'number' && typeof b.key === 'number'
          ? a.key - b.key
          : String(a.key).localeCompare(String(b.key))
      const order = value || a.index - b.index
      return descending ? -order : order
    })
    .map((entry) => entry.item)
}
export function orderSlots(
  state: Pick<GameState,'slots'>,
  visible: SlotInstance[],
  f: Pick<CollectionFilters, 'sort' | 'descending'>,
  value:(id:string)=>string,
): SlotInstance[] {
  if(f.sort==='Recent'){const chosen=new Set(visible),result=state.slots.filter(item=>chosen.has(item));return f.descending?result.reverse():result}
  if (f.sort === 'Value') {
    const values = new Map(visible.map((slot) => [slot, decimal(value(slot.id))]))
    const indices = new Map(state.slots.map((slot, index) => [slot, index]))
    return [...visible].sort((a, b) => {
      const result = values.get(a)!.cmp(values.get(b)!) || indices.get(a)! - indices.get(b)!
      return f.descending ? -result : result
    })
  }
  return orderCollection(
    state.slots,
    visible,
    (slot) => {
      switch (f.sort) {
        case 'Name':
          return slot.name
        case 'Level':
          return slot.level
        case 'Capacity':
          return slotCapacity(slot)
        case 'Recent':
          return 0
        case 'Value':
          throw Error('Value sort handled above')
        default:
          return assertNever(f.sort, 'Collection sort')
      }
    },
    f.descending,
  )
}
export function orderWheels(
  state: Pick<GameState,'wheels'|'upgrades'>,
  visible: WheelInstance[],
  f: Pick<CollectionFilters, 'sort' | 'descending'>,
): WheelInstance[] {
  if(f.sort==='Recent'){const chosen=new Set(visible),result=state.wheels.filter(item=>chosen.has(item));return f.descending?result.reverse():result}
  return orderCollection(
    state.wheels,
    visible,
    (w) => {
      switch (f.sort) {
        case 'Name':
          return w.name
        case 'Level':
          return w.level
        case 'Capacity':
        case 'Value':
          return wheelCapacity(w,state)
        case 'Recent':
          return 0
        default:
          return assertNever(f.sort, 'Collection sort')
      }
    },
    f.descending,
  )
}
