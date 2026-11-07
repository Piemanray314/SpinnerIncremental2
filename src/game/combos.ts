import { COMBO_RULES_V1 as RULES } from '../content/comboRules'
import {UPGRADE} from '../content/upgradeIds'
import {SLOT_COLORS} from '../content/slotColors'
import {amount,decimal} from './numbers'
import {CalculationError} from './errors'
import {leaf,operation,calculate} from './calculationV1'
import type {ComboInputs,ComboResult,GlobalUpgrades,Landing,WheelCombo} from './types'
import type {SlotColor} from '../content/slotColors'
export const freshCombo=():WheelCombo=>({color:null,count:0})
export const comboInputs=(u:GlobalUpgrades):ComboInputs=>({unlocked:u[UPGRADE.comboGamer]>0,strongo:u[UPGRADE.strongoCombo],congo:u[UPGRADE.comboCongo],scaling:u[UPGRADE.scalingCombo]})
export function validComboHistory(v:unknown):v is WheelCombo {
 if(!v||typeof v!=='object')return false
 const h=v as WheelCombo
 return (h.color===null||typeof h.color==='string'&&Object.hasOwn(SLOT_COLORS,h.color))&&Number.isSafeInteger(h.count)&&h.count>=0&&(h.color!==null||h.count===0)
}
export function validateComboInputs(v:unknown):asserts v is ComboInputs {
 const p=v as ComboInputs
 if(!p||typeof p.unlocked!=='boolean'||![p.strongo,p.congo,p.scaling].every(n=>Number.isSafeInteger(n)&&n>=0)||p.congo>RULES.maxCongoLevel||!p.unlocked&&(p.strongo||p.congo||p.scaling))throw new CalculationError('COMBO_INPUTS','Invalid accepted combo upgrade inputs.')
}
export function comboOutcome(wheelId:string,previous:WheelCombo,landedColor:SlotColor|null,inputs:ComboInputs):ComboResult {
 validateComboInputs(inputs)
 if(!validComboHistory(previous))throw new CalculationError('COMBO_HISTORY','Invalid previous wheel combo.')
 const color=inputs.unlocked?landedColor:null
 const count=color!==null&&color===previous.color?previous.count+1:0
 if(!Number.isSafeInteger(count))throw new CalculationError('COMBO_RANGE','Combo counter exceeds the supported range.')
 const effective=Math.min(count,RULES.initialCap+inputs.congo)
 const coefficient=amount(decimal(RULES.initialCoefficient).plus(decimal(inputs.strongo).times(RULES.coefficientPerLevel))),exponent=amount(decimal(RULES.initialExponent).plus(decimal(inputs.scaling).times(RULES.exponentPerLevel)))
 const calculation=effective===0?leaf('1','No Color Combo',wheelId,'pies','factor','global','combo.scale'):operation('multiply',[leaf(coefficient,'Combo Coefficient',wheelId,'pies','factor','global','combo.coefficient'),operation('power',[leaf(amount(effective),'Effective Combo Count',wheelId,'pies','count','global','combo.count'),leaf(exponent,'Combo Exponent',wheelId,'pies','factor','global','combo.exponent')],'Combo Growth',wheelId,'pies','factor','global','combo.growth')],'Wheel Color Combo',wheelId,'pies','factor','global','combo.scale')
 return {previous:{...previous},color,count,calculation}
}
export function calculateWithCombos(landings:Landing[],inputs:ComboInputs){
 validateComboInputs(inputs)
 if(!inputs.unlocked)return calculate(landings)
 let total=leaf('1','Starting Combo Total','all','pies','factor','global','combo.start')
 for(const l of landings){if(!l.combo)throw new CalculationError('COMBO_RESULT','Missing accepted combo result.');total=operation('multiply',[total,l.combo.calculation],l.wheelName+': Combo',l.wheelId,'pies','factor','global','combo.step')}
 return calculate(landings,total)
}
