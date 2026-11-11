import { COMBO_RULES_V2 as RULES } from '../content/comboRules'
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
 if(effective===0)return {previous:{...previous},color,count,calculation:leaf('1','No Color Combo',wheelId,'pies','factor','global','combo.scale')}
 const coefficient=amount(decimal(RULES.initialGrowth).plus(decimal(inputs.strongo).times(RULES.coefficientPerLevel))),exponent=amount(decimal(RULES.initialExponent).plus(decimal(inputs.scaling).times(RULES.exponentPerLevel)))
 const calculation=operation('add',[
  leaf(RULES.firstFactor,'First Combo',wheelId,'pies','factor','global','combo.first'),
  operation('multiply',[
   leaf(coefficient,'Growth per Match After First',wheelId,'pies','factor','global','combo.coefficient'),
   operation('power',[leaf(amount(effective-1),'Matches After First',wheelId,'pies','count','global','combo.additionalCount'),leaf(exponent,'Combo Exponent',wheelId,'pies','factor','global','combo.exponent')],'Combo Growth',wheelId,'pies','factor','global','combo.growth'),
  ],'Additional Combo Growth',wheelId,'pies','factor','global','combo.extra'),
 ],'Wheel Color Combo',wheelId,'pies','factor','global','combo.scale')
 return {previous:{...previous},color,count,calculation}
}
export function calculateWithCombos(landings:Landing[],inputs:ComboInputs,rotations=false){
 validateComboInputs(inputs)
 if(!inputs.unlocked){if(rotations)throw new CalculationError('COMBO_ROTATIONS','Combo Rotations requires color combos.');return calculate(landings)}
 let total=leaf('1','Starting Combo Total','all','pies','factor','global','combo.start')
 for(const l of landings){if(!l.combo)throw new CalculationError('COMBO_RESULT','Missing accepted combo result.');total=operation('multiply',[total,l.combo.calculation],l.wheelName+': Combo',l.wheelId,'pies','factor','global','combo.step')}
 const result=calculate(landings,total)
 if(!rotations)return result
 let flat=leaf('0','Starting Combo Rotations','all','rotations','rotations','reward','combo.rotationsStart')
 for(const l of landings){
  const count=Math.min(l.combo!.count,RULES.initialCap+inputs.congo)
  flat=operation('add',[flat,leaf(amount(count),l.wheelName+': Combo Rotations',l.wheelId,'rotations','rotations','reward','combo.rotations')],'All Combo Rotations','all','rotations','rotations','reward','combo.rotationsSum')
 }
 return {...result,rotations:operation('add',[{...result.rotations,term:'reward.rotationSources'},flat],'Total Rotations','all','rotations','rotations','reward','reward.rotations')}
}
