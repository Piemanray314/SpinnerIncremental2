import { getSlot, getWheel, slotDefinition, slotEffect, wheelDefinition } from './entities'
import { slotCalculationV2, wheelScaling } from './calculationV2'
import type { Currency, GameState, SpinUpgrades, SlotInstance, ItemType } from './types'
export { leaf, operation, spinDuration, criticalCalculation, calculate, traceLeaves } from './calculationV1'

export function slotCalculation(slot: Pick<SlotInstance, 'id' | 'definitionId' | 'level' | 'baseValue' | 'quality' | 'purity'>, wheelLevel: number, upgrades: SpinUpgrades, currency: Currency = 'pies', wheelType: ItemType = 'Resource') {
  return slotCalculationV2(slot, { ...slotDefinition(slot), effect: slotEffect(slot) }, wheelLevel, wheelType, upgrades, currency)
}
export function slotValue(state: GameState, slotId: string | null, wheelId?: string) {
  return slotId === null ? '0' : slotCalculation(getSlot(state, slotId), wheelId ? getWheel(state, wheelId).level : 0, state.upgrades, 'pies', wheelId ? wheelDefinition(getWheel(state, wheelId)).type : 'Resource').value
}

export const wheelMultiplier = (level: number, type: ItemType = 'Resource') => wheelScaling(level, type)
