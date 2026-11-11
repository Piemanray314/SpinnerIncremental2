import { UPGRADE } from '../content/upgradeIds'
import { COMBO_RULES_V1 } from '../content/comboRules'
import { criticalCalculation as retainedCritical } from './calculationV1'
import { getSlot, getWheel, slotDefinition, slotEffect, wheelDefinition } from './entities'
import { wheelScaling } from './calculationV8'
import { slotCalculationV8 } from './calculationV8'
import type { Currency, GameState, SpinUpgrades, SlotInstance, ItemType } from './types'
export { leaf, operation } from './tracePrimitives'
export { spinDuration, calculate } from './calculationV1'

export function slotCalculation(slot: Pick<SlotInstance, 'id' | 'definitionId' | 'level' | 'baseValue' | 'quality' | 'purity'>, wheelLevel: number, upgrades: SpinUpgrades, currency: Currency = 'pies', wheelType: ItemType = 'Resource') {
  return slotCalculationV8(slot, { ...slotDefinition(slot), effect: slotEffect(slot) }, wheelLevel, wheelType, upgrades, currency)
}
export function slotValue(state: Pick<GameState,'slots'|'wheels'|'upgrades'>, slotId: string | null, wheelId?: string) {
  if (slotId === null) return '0'
  const wheel = wheelId ? getWheel(state, wheelId) : undefined
  return slotCalculation(getSlot(state, slotId), wheel?.level ?? 0, state.upgrades, 'pies', wheel ? wheelDefinition(wheel).type : 'Resource').value
}

export const wheelMultiplier = (level: number, type: ItemType = 'Resource', currency: Currency = 'pies') => wheelScaling(level, type, currency)

export const criticalCalculation=(wheelId:string,level:number,upgrades:SpinUpgrades,roll:number,eligible=true)=>retainedCritical(wheelId,eligible?level:0,eligible?upgrades:{...upgrades,[UPGRADE.luckyWheels]:0},roll,COMBO_RULES_V1.baseCriticalMultiplier)
