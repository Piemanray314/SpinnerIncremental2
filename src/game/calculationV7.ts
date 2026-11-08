import {nonPieTerms as previousTerms,slotCalculationV6} from './calculationV6'
import {compressedScale} from './resourceSlotCore'
export {compressedScale,wheelScaling} from './resourceSlotCore'
import {operation,leaf} from './calculationV1'
import {findTrace} from './explanation'
import {amount,decimal} from './numbers'
import {UPGRADE} from '../content/upgradeIds'
import {CalculationError} from './errors'
type Inputs=Parameters<typeof previousTerms>
// Play14: Economic Boom is true non-pie resource production, outside logarithms.
export function nonPieTerms(...args:Inputs){
 const terms=previousTerms(...args),[slot,definition,,,upgrades,currency]=args
 const economic=definition.effect.type==='resource'?amount(decimal(upgrades[UPGRADE.economicBoom]).times('.2').plus(1)):'1'
 const support=findTrace(terms.other,t=>t.term==='slot.wheelScale')
 if(!support)throw new CalculationError('RESOURCE_TERMS','Missing support factor.')
 return {...terms,trueScale:operation('multiply',[terms.trueScale,leaf(economic,'Economic Boom',slot.id,currency,'factor','slot','slot.economicScale')],'True Production',slot.id,currency,'factor','slot','slot.trueScale'),other:operation('multiply',[leaf('1','Neutral Factor',slot.id,currency,'factor','slot','resource.neutralFactor'),support],'Other Slot Factors',slot.id,currency,'factor','slot','slot.otherScales')}
}
export function slotCalculationV7(slot:Inputs[0],definition:Inputs[1],wheelLevel:Inputs[2],wheelType:Inputs[3],upgrades:Inputs[4],currency:Inputs[5]='pies'){
 const effect=definition.effect;if(effect.type==='resource')currency=effect.currency
 if(currency==='pies'||effect.type!=='resource'&&effect.type!=='add')return slotCalculationV6(slot,definition,wheelLevel,wheelType,upgrades,currency)
 const {base,trueScale,other}=nonPieTerms(slot,definition,wheelLevel,wheelType,upgrades,currency)
 return operation('multiply',[operation('multiply',[base,trueScale],'True Production',slot.id,currency,currency,'slot','slot.scaleStep'),compressedScale(other,slot.id,currency,'slot')],'Slot Effect',slot.id,currency,currency,'slot','slot.scaleStep')
}
