import { UPGRADE } from '../content/upgradeIds'
import { COMBO_RULES_V1 } from '../content/comboRules'
import { criticalCalculation as retainedCritical } from './calculationV1'
import { getSlot, getWheel, slotDefinition, slotEffect, wheelDefinition } from './entities'
import { wheelScaling } from './calculationV4'
import { slotCalculationV4 } from './calculationV4'
import type { Currency, GameState, SpinUpgrades, SlotInstance, ItemType } from './types'
export { leaf, operation, spinDuration, calculate, traceLeaves } from './calculationV1'

export function slotCalculation(slot: Pick<SlotInstance, 'id' | 'definitionId' | 'level' | 'baseValue' | 'quality' | 'purity'>, wheelLevel: number, upgrades: SpinUpgrades, currency: Currency = 'pies', wheelType: ItemType = 'Resource') {
  return slotCalculationV4(slot, { ...slotDefinition(slot), effect: slotEffect(slot) }, wheelLevel, wheelType, upgrades, currency)
}
export function slotValue(state: GameState, slotId: string | null, wheelId?: string) {
  return slotId === null ? '0' : slotCalculation(getSlot(state, slotId), wheelId ? getWheel(state, wheelId).level : 0, state.upgrades, 'pies', wheelId ? wheelDefinition(getWheel(state, wheelId)).type : 'Resource').value
}

export const wheelMultiplier = (level: number, type: ItemType = 'Resource', currency: Currency = 'pies') => wheelScaling(level, type, currency)

export const criticalCalculation=(wheelId:string,level:number,upgrades:SpinUpgrades,roll:number,eligible=true)=>retainedCritical(wheelId,eligible?level:0,eligible?upgrades:{...upgrades,[UPGRADE.luckyWheels]:0},roll,COMBO_RULES_V1.baseCriticalMultiplier)
