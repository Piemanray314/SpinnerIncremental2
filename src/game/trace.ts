import { COMBO_RULES_V1 } from '../content/comboRules'
import { criticalCalculation as retainedCritical } from './calculationV1'
import { getSlot, getWheel, slotDefinition, slotEffect, wheelDefinition } from './entities'
import { slotCalculationV2, wheelScaling } from './calculationV2'
import type { Currency, GameState, SpinUpgrades, SlotInstance, ItemType } from './types'
export { leaf, operation, spinDuration, calculate, traceLeaves } from './calculationV1'

export function slotCalculation(slot: Pick<SlotInstance, 'id' | 'definitionId' | 'level' | 'baseValue' | 'quality' | 'purity'>, wheelLevel: number, upgrades: SpinUpgrades, currency: Currency = 'pies', wheelType: ItemType = 'Resource') {
  return slotCalculationV2(slot, { ...slotDefinition(slot), effect: slotEffect(slot) }, wheelLevel, wheelType, upgrades, currency)
}
export function slotValue(state: GameState, slotId: string | null, wheelId?: string) {
  return slotId === null ? '0' : slotCalculation(getSlot(state, slotId), wheelId ? getWheel(state, wheelId).level : 0, state.upgrades, 'pies', wheelId ? wheelDefinition(getWheel(state, wheelId)).type : 'Resource').value
}

export const wheelMultiplier = (level: number, type: ItemType = 'Resource') => wheelScaling(level, type)

export const criticalCalculation=(wheelId:string,level:number,upgrades:SpinUpgrades,roll:number)=>retainedCritical(wheelId,level,upgrades,roll,COMBO_RULES_V1.baseCriticalMultiplier)
