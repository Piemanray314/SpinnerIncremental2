import { UPGRADE } from '../content/upgradeIds'
import { freshCombo } from './combos'
import { SLOT_DEFINITIONS, WHEEL_DEFINITIONS } from '../content/catalog'
import { SLOT_COLORS } from '../content/slotColors'
import { TUNING } from '../content/tuning'
import { initialAngle } from './geometry'
import { capacityFor,capacityBonusAtLevel } from './itemMath'
import { effectType } from './effects'
import { ConfigurationError, RuleRejection, NumericRangeError } from './errors'
import type { GameState, SlotInstance, WheelInstance, ItemType, SlotEffect } from './types'

export function slotDefinition(slot: Pick<SlotInstance, 'definitionId'>) {
  if (!Object.hasOwn(SLOT_DEFINITIONS, slot.definitionId)) throw new ConfigurationError('SLOT_DEFINITION', 'Unknown slot definition.')
  return SLOT_DEFINITIONS[slot.definitionId]
}
export const slotEffect = (slot: Pick<SlotInstance, 'definitionId' | 'baseValue'>): SlotEffect => ({ ...slotDefinition(slot).effect, value: slot.baseValue })
function baseWheelDefinition(wheel:Pick<WheelInstance,'definitionId'>){
 if(!Object.hasOwn(WHEEL_DEFINITIONS,wheel.definitionId))throw new ConfigurationError('WHEEL_DEFINITION','Unknown wheel definition.')
 return WHEEL_DEFINITIONS[wheel.definitionId]
}
export const wheelType=(wheel:Pick<WheelInstance,'definitionId'>)=>baseWheelDefinition(wheel).type
export const wheelBaseValue=(wheel:Pick<WheelInstance,'definitionId'>)=>baseWheelDefinition(wheel).baseValue
export function wheelDefinition(wheel: Pick<WheelInstance, 'definitionId'> & Partial<Pick<WheelInstance,'wheelcha'|'slots'>>) {
  const frame=baseWheelDefinition(wheel)
  return wheel.wheelcha?{...frame,description:'A support wheel with '+(wheel.slots?.length??frame.maxSlots)+' positions.',color:SLOT_COLORS[wheel.wheelcha.color],maxCapacity:wheel.wheelcha.baseCapacity,maxSlots:wheel.slots?.length??frame.maxSlots}:frame
}
export function getSlot(state: Pick<GameState,'slots'>, id: string) {
  const slot = state.slots.find(s => s.id === id)
  if (!slot) throw new RuleRejection('Select an owned slot.')
  return slot
}
export function getWheel(state: Pick<GameState,'wheels'>, id: string) {
  const wheel = state.wheels.find(w => w.id === id)
  if (!wheel) throw new RuleRejection('Select an owned wheel.')
  return wheel
}
export const activeWheels = (state: Pick<GameState,'wheels'|'loadout'>) => [state.loadout.mainWheelId, ...state.loadout.supportWheelIds].filter((id):id is string=>id!==null).map(id => getWheel(state, id))
export const slotType = (slot: Pick<SlotInstance, 'definitionId'>): ItemType => {
  return effectType(slotDefinition(slot).effect.type)
}
export function createSlot(id: string, definitionId: string): SlotInstance {
  const definition = slotDefinition({ definitionId })
  return { scrapProtected:false, id, definitionId, name: definition.name, level: 1, tier: 1, baseValue: definition.effect.value, quality: 1, purity: 1, color: definition.color }
}
export function createWheel(id: string, definitionId: string): WheelInstance {
  const definition = wheelDefinition({ definitionId })
  return { scrapProtected:false, combo:freshCombo(), id, definitionId, name: definition.name, level: 0, quality: 1, purity: 1, priceRevision: 'wheel-6', slots: Array<string | null>(definition.maxSlots).fill(null), angle: initialAngle(definition.maxSlots), lastUpgradeCost: '0' }
}
export const maxSlotLevel = (slot: SlotInstance) => slot.tier * TUNING.levelsPerTier
export function slotCapacity(slot: SlotInstance): number {
  const effect = slotEffect(slot)
  if (effect.type === 'modifier') throw new ConfigurationError('CAPACITY_UNSUPPORTED', 'Modifier capacity is not defined.')
  return capacityFor(effect.value, effect.type==='resource'&&effect.currency==='scraps'?'multiply':effect.type, slot.quality, slot.purity)
}
export const usedCapacity = (state: GameState, wheel: WheelInstance,slots?:ReadonlyMap<string,SlotInstance>) => wheel.slots.reduce<number>((total, id) => total + (id === null ? 0 : slotCapacity(slots?.get(id)??getSlot(state,id))), 0)
export function slotPlacement(state: GameState, id: string) {
  const wheel = state.wheels.find(w => w.slots.includes(id))
  return wheel ? 'Equipped in ' + wheel.name : 'Not Equipped'
}
export function replacementProblem(state: GameState, wheel: WheelInstance, position: number, slotId: string) {
  if (!activeWheels(state).some(active=>active.id===wheel.id)) return 'Equip this wheel before adding slots.'
  if (!Number.isInteger(position) || position < 0 || position >= wheel.slots.length) return 'Select a wheel position.'
  if (!state.inventory.includes(slotId)) return 'Select an available inventory slot.'
  const slots=new Map(state.slots.map(slot=>[slot.id,slot]))
  const definition = baseWheelDefinition(wheel), slot = slots.get(slotId)??getSlot(state,slotId)
  if (!definition.compatibleTypes.includes(slotType(slot))) return 'This slot does not fit this wheel.'
  const previousId = wheel.slots[position]
  const previousCost = previousId === null ? 0 : slotCapacity(slots.get(previousId)??getSlot(state,previousId))
  if (usedCapacity(state, wheel, slots) - previousCost + slotCapacity(slot) > wheelCapacity(wheel,state)) return 'This replacement would exceed wheel capacity.'
  return null
}
export function wheelSwapProblem(state: GameState, activeId: string, selectedId: string) {
  if (activeId === selectedId) return 'This wheel is already loaded.'
  const active = getWheel(state, activeId), selected = getWheel(state, selectedId)
  const ids = [state.loadout.mainWheelId, ...state.loadout.supportWheelIds]
  const index = ids.indexOf(activeId), otherIndex = ids.indexOf(selectedId)
  if (index < 0) return 'Select an active wheel.'
  if (!wheelDefinition(selected).roles.includes(index === 0 ? 'main' : 'support')) return 'This wheel does not fit that active position.'
  if (otherIndex >= 0 && !wheelDefinition(active).roles.includes(otherIndex === 0 ? 'main' : 'support')) return 'The exchanged wheel does not fit the other active position.'
  return null
}

export const slotColor = (slot: SlotInstance) => SLOT_COLORS[slot.color]

export function wheelCapacity(wheel:WheelInstance,state:Pick<GameState,'upgrades'>):number{const frame=baseWheelDefinition(wheel),total=(wheel.wheelcha?wheel.wheelcha.baseCapacity:frame.maxCapacity)+capacityBonusAtLevel(wheel.level)+state.upgrades[UPGRADE.jumboMuffin];if(!Number.isSafeInteger(total))throw new NumericRangeError();return total}
