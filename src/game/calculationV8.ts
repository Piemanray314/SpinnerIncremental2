import {slotCalculationV4} from './calculationV4'
import {intrinsicSlotValue,assertItemRatings} from './itemMath'
import {leaf,operation} from './calculationV1'
import {compressedScale,wheelScaling} from './resourceSlotCore'
import {amount,decimal} from './numbers'
import {UPGRADE} from '../content/upgradeIds'
import {assertNever,ConfigurationError} from './errors'
import type {Currency,ItemType,SlotInstance,SlotDefinition,SpinUpgrades} from './types'
export {compressedScale,wheelScaling} from './resourceSlotCore'
type Slot=Pick<SlotInstance,'id'|'level'|'quality'|'purity'>
type Definition=Pick<SlotDefinition,'effect'|'levelRule'>
export function nonPieTerms(slot:Slot,definition:Definition,wheelLevel:number,wheelType:ItemType,upgrades:SpinUpgrades,currency:Currency){
 assertItemRatings(slot.quality,slot.purity)
 const effect=definition.effect
 if(currency==='pies'||effect.type!=='resource'&&effect.type!=='add')throw new ConfigurationError('RESOURCE_TERMS','Expected a non-pie additive contribution.')
 let intrinsic:string
 switch(definition.levelRule){
  case 'quality-level':intrinsic=intrinsicSlotValue(effect.value,effect.type==='resource'&&effect.currency==='scraps'?'multiply':effect.type,slot.level,slot.quality);break
  case 'none':intrinsic=effect.value;break
  case 'resource-flat':case 'support-percent':throw new ConfigurationError('LEVEL_INTERPRETATION','Legacy level rules require a retained interpretation.')
  default:return assertNever(definition.levelRule,'Slot level rule')
 }
 const base=leaf(intrinsic,'Base, Quality and Level',slot.id,currency,currency,'slot','slot.intrinsic')
 const wheel=leaf(wheelType==='Resource'||effect.type==='add'?wheelScaling(wheelLevel,wheelType,currency):'1','Wheel Level',slot.id,currency,'factor','slot','slot.trueScale')
 const economic=effect.type==='resource'?amount(decimal(upgrades[UPGRADE.economicBoom]).times('.2').plus(1)):'1'
 const trueScale=operation('multiply',[wheel,leaf(economic,'Economic Boom',slot.id,currency,'factor','slot','slot.economicScale')],'True Production',slot.id,currency,'factor','slot','slot.trueScale')
 const support=leaf(wheelType==='Support'&&effect.type!=='add'?wheelScaling(wheelLevel,wheelType,currency):'1','Support Wheel Level',slot.id,currency,'factor','slot','slot.wheelScale')
 const other=operation('multiply',[leaf('1','Neutral Factor',slot.id,currency,'factor','slot','resource.neutralFactor'),support],'Other Slot Factors',slot.id,currency,'factor','slot','slot.otherScales')
 return {base,trueScale,other}
}
export function slotCalculationV8(slot:Slot,definition:Definition,wheelLevel:number,wheelType:ItemType,upgrades:SpinUpgrades,currency:Currency='pies'){
 const effect=definition.effect;if(effect.type==='resource')currency=effect.currency
 if(currency==='pies'||effect.type!=='resource'&&effect.type!=='add')return slotCalculationV4(slot,definition,wheelLevel,wheelType,upgrades,currency)
 const {base,trueScale,other}=nonPieTerms(slot,definition,wheelLevel,wheelType,upgrades,currency)
 return operation('multiply',[operation('multiply',[base,trueScale],'True Production',slot.id,currency,currency,'slot','slot.scaleStep'),compressedScale(other,slot.id,currency,'slot')],'Slot Effect',slot.id,currency,currency,'slot','slot.scaleStep')
}
