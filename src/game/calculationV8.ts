import {slotCalculationV7,nonPieTerms as previousTerms} from './calculationV7'
import {intrinsicSlotValue} from './itemMath'
import {leaf,operation} from './calculationV1'
import {compressedScale} from './resourceSlotCore'
export {compressedScale,wheelScaling} from './resourceSlotCore'
type Inputs=Parameters<typeof previousTerms>
export function nonPieTerms(...args:Inputs){const result=previousTerms(...args),[slot,definition,,,,currency]=args
 if(definition.effect.type!=='resource'||definition.effect.currency!=='scraps'||definition.levelRule!=='quality-level')return result
 return {...result,base:leaf(intrinsicSlotValue(definition.effect.value,'multiply',slot.level,slot.quality),'Base, Quality and Level',slot.id,currency,currency,'slot','slot.intrinsic')}
}
export function slotCalculationV8(slot:Inputs[0],definition:Inputs[1],wheelLevel:Inputs[2],wheelType:Inputs[3],upgrades:Inputs[4],currency:Inputs[5]='pies'){
 const effect=definition.effect;if(effect.type!=='resource'||effect.currency!=='scraps')return slotCalculationV7(slot,definition,wheelLevel,wheelType,upgrades,currency)
 currency='scraps';const {base,trueScale,other}=nonPieTerms(slot,definition,wheelLevel,wheelType,upgrades,currency)
 return operation('multiply',[operation('multiply',[base,trueScale],'True Production',slot.id,currency,currency,'slot','slot.scaleStep'),compressedScale(other,slot.id,currency,'slot')],'Slot Effect',slot.id,currency,currency,'slot','slot.scaleStep')
}
