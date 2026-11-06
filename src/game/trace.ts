import { getSlot, getWheel, slotDefinition } from './entities'
import { slotCalculationV1 } from './calculationV1'
import type { Currency, GameState, SpinUpgrades, SlotInstance } from './types'
export { leaf, operation, wheelMultiplier, spinDuration, criticalCalculation, calculate, traceLeaves } from './calculationV1'

export function slotCalculation(slot: Pick<SlotInstance, 'id' | 'definitionId' | 'level'>, wheelLevel: number, upgrades: SpinUpgrades, currency: Currency = 'pies') {
  return slotCalculationV1(slot, slotDefinition(slot), wheelLevel, upgrades, currency)
}
export function slotValue(state: GameState, slotId: string | null, wheelId?: string) {
  return slotId === null ? '0' : slotCalculation(getSlot(state, slotId), wheelId ? getWheel(state, wheelId).level : 0, state.upgrades).value
}
