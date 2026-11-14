import {calculateResourceRewards} from './resourceRewards'
import {leaf,operation} from './trace'
import {amount,decimal} from './numbers'
import type {Amount} from './numbers'
import type {ComboInputs,Landing,SpinUpgrades,Trace} from './types'
export function applyMuffinRewards(result:ReturnType<typeof calculateResourceRewards>,levels:readonly number[],regular:(level:number)=>Amount,feeds=0){
 let pies=result.pies
 if(levels[0])pies=operation('multiply',[pies,leaf(regular(levels[0]),'Regular Muffin','muffins','pies','factor','global')],'Regular Muffin','muffins','pies','pies','reward')
 if(feeds)pies=operation('multiply',[pies,leaf(amount(decimal(feeds).plus(1).pow(2)),'Muffin Monster Pie Multiplier','feeding','pies','factor','global')],'Muffin Monster Pie Multiplier','feeding','pies','pies','reward')
 if(levels[2])pies=operation('power',[pies,leaf(amount(decimal(1).plus(decimal(levels[2]).times('.001'))),'Raisin Muffin','muffins','pies','factor','global')],'Raisin Muffin','muffins','pies','pies','reward')
 const scale=(trace:Trace):Trace=>{
  // Additive resource production never contains physical wheel travel.
  if(trace.term==='reward.resourceRotations'||trace.term==='reward.scraps')return trace
  if(trace.term==='travel.rotations')return operation('multiply',[trace,leaf(amount(1+2*levels[1]),'Chocolate Chip Muffin','muffins','rotations','factor','global')],'Chocolate Chip Muffin','muffins','rotations','rotations','travel')
  if(!trace.children.length)return trace
  const [left,right]=trace.children,nextLeft=scale(left),nextRight=scale(right)
  return nextLeft===left&&nextRight===right?trace:operation(trace.op as Exclude<Trace['op'],'value'>,[nextLeft,nextRight],trace.label,trace.source,trace.currency,trace.unit,trace.target,trace.term)
 }
 let rotations=levels[1]?scale(result.rotations):result.rotations
 if(feeds)rotations=operation('multiply',[rotations,leaf(amount(decimal(feeds).plus(1)),'Muffin Monster Rotation Multiplier','feeding','rotations','factor','global')],'Muffin Monster Rotation Multiplier','feeding','rotations','rotations','reward')
 return {...result,pies,rotations}
}
export const linearRegularFactor=(level:number)=>amount(1+4*level)
export function calculateMuffinRewards(landings:Landing[],combo:ComboInputs,upgrades:SpinUpgrades,rotations=false,levels:readonly number[]=[0,0,0]){
 return applyMuffinRewards(calculateResourceRewards(landings,combo,upgrades,rotations),levels,linearRegularFactor)
}
