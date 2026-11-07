import { activeWheels, getSlot, getWheel, slotType, wheelDefinition } from '../game/entities'
import type { GameState } from '../game/types'
export type ItemSelection = { kind: 'slot' | 'wheel'; id: string } | null
// UI focus only: no ownership/loadout/levels or save fields are changed.
export function buildFocus(state: GameState, selection: ItemSelection) {
  const active = activeWheels(state)
  const slot = selection?.kind === 'slot' ? getSlot(state, selection.id) : null
  const mounted = slot && state.wheels.find(wheel => wheel.slots.includes(slot.id))
  const selectedWheel = selection?.kind === 'wheel' ? getWheel(state, selection.id) : null
  const compatible = slot ? state.wheels.filter(wheel => wheelDefinition(wheel).compatibleTypes.includes(slotType(slot))) : active
  const wheel = mounted || (selectedWheel && active.includes(selectedWheel) ? selectedWheel : null) || active.find(wheel => compatible.includes(wheel) && (!selectedWheel || wheelDefinition(selectedWheel).roles.some(role => wheelDefinition(wheel).roles.includes(role)))) || compatible[0] || active[0]
  return { kind: selection?.kind ?? 'slot', wheelId: wheel.id, position: mounted ? mounted.slots.indexOf(slot!.id) : null, inventoryId: slot?.id ?? state.inventory[0] ?? null, ownedWheelId: selectedWheel?.id ?? wheel.id }
}
