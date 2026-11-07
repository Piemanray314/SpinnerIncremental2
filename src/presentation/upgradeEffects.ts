import {UPGRADE} from '../content/upgradeIds'
import type {GameState,UpgradeId} from '../game/types'
import {decimal,amount} from '../game/numbers'
import {spinDuration} from '../game/trace'
import {assertNever} from '../game/errors'
import {formatNumber,formatMultiplier,formatPercentage,formatDuration} from './numbers'
import type {FormatOptions} from './numbers'
import {formatCurrency} from './currencies'
export function upgradeCurrentEffect(state:GameState,id:UpgradeId,options:FormatOptions={}):string {
 const level=state.upgrades[id]
 switch(id){
  case UPGRADE.tastyPies:return '+'+formatCurrency(amount(level),'pies',options)+' per Pie Slot'
  case UPGRADE.scrumptiousPies:return formatMultiplier(amount(decimal(2).pow(level)),options)+' Pie Slot Production'
  case UPGRADE.economicBoom:return '+'+formatPercentage(amount(decimal(level).times(20)),options)+' Resource Production'
  case UPGRADE.fasterWheels:return formatDuration(spinDuration(state.upgrades))+' Spin Duration'
  case UPGRADE.luckyWheels:return '+'+formatPercentage(level,options)+' Critical Chance'
  case UPGRADE.powerWheels:return formatMultiplier(amount(decimal('1.1').pow(level)),options)+' Critical Magnitude'
  case UPGRADE.anotherOne:return level?'1 Support Position / Addition Wheel Granted':'Not Unlocked'
  case UPGRADE.multipliers:return level?'1 Support Position / Multiplier Wheel Granted':'Not Unlocked'
  case UPGRADE.additionalWheelSlot:return '+'+formatNumber(level,options)+' Support Positions'
  case UPGRADE.spinningForSlots:return level?'Slotcha Unlocked':'Not Unlocked'
  case UPGRADE.infiniteEnergyGlitch:return level?'Automatic Spins Unlocked':'Not Unlocked'
  case UPGRADE.comboRotations:return level?'Capped Combo Count as Flat Rotations per Wheel':'Not Unlocked'
  case UPGRADE.comboGamer:return level?'Color Combos Unlocked':'Not Unlocked'
  case UPGRADE.strongoCombo:return formatNumber(amount(decimal(level).times('.1').plus('.1')),options)+' Growth per Match After First'
  case UPGRADE.comboCongo:return formatNumber(10+level,options)+' Effective Combo Cap'
  case UPGRADE.scalingCombo:return formatNumber(amount(decimal(level).times('.01').plus(1)),options)+' Combo Exponent'
  default:return assertNever(id,'Upgrade contribution')
 }
}
