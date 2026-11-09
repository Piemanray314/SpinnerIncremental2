import {calculateResourceRewards} from './resourceRewards'
import {leaf,operation} from './trace'
import {amount,decimal} from './numbers'
import type {ComboInputs,Landing,SpinUpgrades,Trace} from './types'
export function calculateMuffinRewards(landings:Landing[],combo:ComboInputs,upgrades:SpinUpgrades,rotations=false,levels:readonly number[]=[0,0,0]){
 const result=calculateResourceRewards(landings,combo,upgrades,rotations)
 let pies=result.pies
 if(levels[0])pies=operation('multiply',[pies,leaf(amount(1+4*levels[0]),'Regular Muffin','muffins','pies','factor','global')],'Regular Muffin','muffins','pies','pies','reward')
 if(levels[2])pies=operation('power',[pies,leaf(amount(decimal(1).plus(decimal(levels[2]).times('.001'))),'Raisin Muffin','muffins','pies','factor','global')],'Raisin Muffin','muffins','pies','pies','reward')
 const scale=(trace:Trace):Trace=>{
  if(trace.term==='travel.rotations')return operation('multiply',[trace,leaf(amount(1+2*levels[1]),'Chocolate Chip Muffin','muffins','rotations','factor','global')],'Chocolate Chip Muffin','muffins','rotations','rotations','travel')
  if(!trace.children.length)return trace
  return operation(trace.op as Exclude<Trace['op'],'value'>,trace.children.map(scale) as [Trace,Trace],trace.label,trace.source,trace.currency,trace.unit,trace.target,trace.term)
 }
 return {...result,pies,rotations:levels[1]?scale(result.rotations):result.rotations}
}
