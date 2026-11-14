import {UPGRADE} from '../content/upgradeIds'
import {leaf,operation} from '../game/tracePrimitives'
import {NumericRangeError} from '../game/errors'
import type {Spin,Trace} from '../game/types'
// Display-only derivations from accepted inputs. A candidate must reproduce the
// accepted factor exactly; retained interpretations otherwise keep their AST.
export function factorCalculation(spin:Spin,trace:Trace):Trace|null {
 if(trace.op!=='value'||trace.unit!=='factor')return null
 const n=(value:string|number,label='Value')=>leaf(String(value),label,trace.source,trace.currency,'count',trace.target)
 const op=(kind:'add'|'multiply'|'power',left:Trace,right:Trace)=>operation(kind,[left,right],trace.label,trace.source,trace.currency,'factor',trace.target,trace.term)
 const add=(a:Trace,b:Trace)=>op('add',a,b),mul=(a:Trace,b:Trace)=>op('multiply',a,b),pow=(a:Trace,b:Trace)=>op('power',a,b)
 const candidates:Trace[]=[]
 try{
  switch(trace.term){
   case 'slot.scrumptiousScale':candidates.push(pow(n(2),n(spin.upgrades[UPGRADE.scrumptiousPies],'Scrumptious Pies Level')));break
   case 'slot.economicScale':candidates.push(add(n(1),mul(n('.2'),n(spin.upgrades[UPGRADE.economicBoom],'Economic Boom Level'))));break
   case 'slot.wheelScale':case 'slot.trueScale':{
    const l=spin.landings.find(l=>l.slotId===trace.source)
    if(l){const level=n(l.wheelLevel,'Wheel Level');if(l.wheelType==='Support')candidates.push(pow(n('1.4'),level));else if(l.wheelType==='Resource')candidates.push(trace.currency==='pies'?pow(n(2),level):spin.calculationVersion>=12?add(n(1),mul(n('.5'),level)):pow(n('1.5'),level))}
    break
   }
   case 'combo.coefficient':if(spin.comboUpgrades)candidates.push(add(n(spin.calculationVersion===8?'1.1':'.1'),mul(n('.1'),n(spin.comboUpgrades.strongo,'Strongo Combo Level'))));break
   case 'combo.exponent':if(spin.comboUpgrades)candidates.push(add(n(1),mul(n('.01'),n(spin.comboUpgrades.scaling,'Scaling Combo Level'))));break
   case 'literal':
    if(trace.source==='feeding'&&spin.feeds!==undefined){const base=add(n(spin.feeds,'Feeds'),n(1));candidates.push(trace.currency==='pies'?pow(base,n(2)):base)}
    if(trace.source==='muffins'&&spin.muffins){
     const [regular,chocolate,raisin]=spin.muffins
     if(trace.currency==='rotations')candidates.push(add(n(1),mul(n(2),n(chocolate,'Chocolate Chip Muffin Level'))))
     else if(trace.currency==='pies'){
      const level=n(regular,'Regular Muffin Level')
      candidates.push(spin.calculationVersion>=18?add(n(1),mul(mul(n(2),level),add(level,n(2)))):add(n(1),mul(n(4),level)))
      candidates.push(add(n(1),mul(n('.001'),n(raisin,'Raisin Muffin Level'))))
     }
    }
    break
  }
  return candidates.find(candidate=>candidate.value===trace.value)??null
 }catch(error){if(error instanceof NumericRangeError)return null;throw error}
}
