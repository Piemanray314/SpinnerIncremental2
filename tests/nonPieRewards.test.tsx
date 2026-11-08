import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {freshState,acceptSpin,settleSpin,transact} from '../src/game/engine'
import {createSlot} from '../src/game/entities'
import {calculateResourceRewards} from '../src/game/resourceRewards'
import {slotCalculationV5,wheelScaling} from '../src/game/calculationV5'
import {criticalCalculation,leaf} from '../src/game/trace'
import {freshCombo} from '../src/game/combos'
import {findTrace,selectionFor,selectedTrace} from '../src/game/explanation'
import {UPGRADE} from '../src/content/upgradeIds'
import {amount,decimal} from '../src/game/numbers'
import {decodeSave,encodeSave} from '../src/persistence/codec'
import {validateSpinSnapshot} from '../src/game/snapshots'
import {Breakdown} from '../src/ui/Breakdown'
import type {Landing} from '../src/game/types'
const upgrades=freshState().upgrades,inputs={unlocked:false,strongo:0,congo:0,scaling:0}
function landing(id:string,operation:'resource'|'add'|'multiply',base:string,level=0,critical=false,currency:'pies'|'rotations'='rotations'):Landing{
 const effect=operation==='resource'?{type:operation,currency,value:base}as const:{type:operation,target:currency,value:base}as const
 const type=operation==='resource'?'Resource':'Support',calculation=slotCalculationV5({id,level:1,quality:1,purity:1},{effect,levelRule:'none'},level,type,upgrades,currency)
 return{wheelId:'w-'+id,wheelDefinitionId:'frozen',wheelName:id,wheelColor:'#fff',wheelLevel:level,wheelType:type,wheelQuality:1,wheelPurity:1,slotId:id,slotDefinitionId:'frozen',slotName:id,slotLevel:1,slotTier:1,slotQuality:1,slotPurity:1,slotColor:'brown',combo:{previous:freshCombo(),color:null,count:0,calculation:leaf('1','No Combo','w-'+id,'pies','factor','global','combo.scale')},index:0,positionCount:1,from:0,to:0,travel:1080,effect,levelRule:'none',operation,currency,base,value:calculation.value,calculation,critical:criticalCalculation('w-'+id,critical?100:0,upgrades,.99)}
}
describe('logarithmic non-pie rewards',()=>{
 it('keeps additive wheel growth outside the log and combines all other factors once',()=>{
  const resource=landing('resource','resource','2',2,true),multiplier=landing('multiplier','multiply','25',0,true)
  const result=calculateResourceRewards([resource,multiplier],inputs,upgrades)
  expect(wheelScaling(2,'Resource','rotations')).toBe('2');expect(result.globalMultiplier.value).toBe('4')
  expect(findTrace(result.rotations,t=>t.term==='resource.otherScales'&&t.source==='resource')!.value).toBe('100')
  expect(findTrace(result.rotations,t=>t.term==='resource.compression')!.value).toBe('3')
  expect(findTrace(result.rotations,t=>t.term==='reward.resourceRotations')!.value).toBe('12') // 2 × (1+.5×2) × (1+log10(25×2×2))
  expect(result.rotations.value).toBe('18') // plus six physical rotations
 })
 it('keeps addition/multiplication support order meaningful',()=>{
  const r=landing('r','resource','10',2),a=landing('a','add','5'),m=landing('m','multiply','100')
  const forward=calculateResourceRewards([r,a,m],inputs,upgrades),reverse=calculateResourceRewards([r,m,a],inputs,upgrades)
  expect(findTrace(forward.rotations,t=>t.term==='reward.resourceRotations')!.value).toBe('75') // (10×2 +5)×3
  expect(findTrace(reverse.rotations,t=>t.term==='reward.resourceRotations')!.value).toBe('65') // 10×2×3 +5
  expect(forward.rotations.value).toBe('84');expect(reverse.rotations.value).toBe('74')
 })
 it('includes support-wheel scaling inside the log without compressing intrinsic flat values',()=>{
  const r=landing('r','resource','2'),a=landing('a','add','5',1)
  const result=calculateResourceRewards([r,a],inputs,upgrades),expected=amount(decimal(5).times(decimal('1.4').log(10).plus(1)).plus(2))
  expect(findTrace(result.rotations,t=>t.term==='reward.resourceRotations')!.value).toBe(expected)
  expect(findTrace(result.rotations,t=>t.term==='slot.intrinsic'&&t.source==='a')!.value).toBe('5')
 })
 it('keeps pies, physical rotations and capped flat combo rotations outside this nerf',()=>{
  const r=landing('r','resource','2',2,true,'pies'),m=landing('m','multiply','25',0,true,'pies')
  const result=calculateResourceRewards([r,m],inputs,upgrades);expect(result.pies.value).toBe('800');expect(result.rotations.value).toBe('6') // 2×2²×25×2×2
  const combo={unlocked:true,strongo:0,congo:0,scaling:0};for(const l of[r,m])l.combo={previous:{color:'brown',count:100},color:'brown',count:101,calculation:leaf('2','Capped Combo',l.wheelId,'pies','factor','global','combo.scale')}
  const extra=calculateResourceRewards([r,m],combo,upgrades,true);expect(extra.pies.value).toBe('3200');expect(extra.rotations.value).toBe('26')
  const nonPie=[landing('nr','resource','2',2,true),landing('nm','multiply','25',0,true)];for(const l of nonPie)l.combo={previous:{color:'brown',count:100},color:'brown',count:101,calculation:leaf('2','Capped Combo',l.wheelId,'pies','factor','global','combo.scale')}
  const compressed=calculateResourceRewards(nonPie,combo,upgrades,true);expect(compressed.rotations.value).toBe(amount(decimal(4).times(decimal(400).log(10).plus(1)).plus(26)))
 })
 it('handles huge factors without native-number conversion',()=>{
  const result=calculateResourceRewards([landing('r','resource','2'),landing('m','multiply','1e+1000')],inputs,upgrades)
  expect(result.rotations.value).toBe('2008');expect(findTrace(result.rotations,t=>t.term==='resource.compression')!.value).toBe('1001')
 })
 it('resolves repeated contribution categories by stable source, independently of labels',()=>{
  const r=landing('r','resource','10'),a=landing('a','add','5'),m=landing('m','multiply','100'),result=calculateResourceRewards([r,a,m],inputs,upgrades)
  const spin={...acceptSpin(freshState(),1000,()=>.3).pending!,landings:[r,a,m],...result}
  const source=findTrace(spin.rotations,t=>t.term==='resource.compression'&&t.source==='a')!;source.label='Replaceable Copy'
  expect(selectedTrace(spin,selectionFor(spin,source))).toBe(source)
 })
 it('survives refresh, stores the accepted interpretation and pays exactly once despite mid-spin purchases',()=>{
  let s=freshState();s.guide.step=10;s.rotations=s.lifetimeRotations='100000';s.pies=s.lifetimePies='10000';s=transact(transact(s,{type:'upgrade-wheel',wheelId:'main'}),{type:'upgrade-wheel',wheelId:'main'});s.upgrades[UPGRADE.economicBoom]=5
  const slot=createSlot('s6','rotation');slot.baseValue='2';s.slots.push(slot);s.nextSlot=7;s.inventory.push('s1');s.wheels[0].slots[0]=slot.id
  let draw=0;const accepted=acceptSpin(s,1000,()=>draw++%2?.99:0),spin=accepted.pending!
  expect(spin.calculationVersion).toBe(12);const resource=amount(decimal(4).times(decimal(2).log(10).plus(1))),expected=amount(decimal(resource).plus('3.125'))
  expect(spin.rotations.value).toBe(expected);validateSpinSnapshot(spin)
  const semantic=(t:typeof spin.rotations)=>{expect(t.term).not.toBe('literal');t.children.forEach(semantic)};semantic(spin.rotations)
  const changed=transact(accepted,{type:'gui-scale',percent:100});expect(changed.pending).toEqual(spin)
  const loaded=decodeSave(encodeSave(changed));expect(loaded.pending).toEqual(spin);const done=settleSpin(loaded,3000);expect(done.rotations).toBe(amount(decimal(s.rotations).plus(expected)));expect(settleSpin(done,999999)).toBe(done)
  const renamed=structuredClone(spin);for(const l of renamed.landings)l.wheelName='Changed Copy';const source=findTrace(renamed.rotations,t=>t.term==='resource.compression')!;source.label='Completely Different';validateSpinSnapshot(renamed)
  const selection=selectionFor(renamed,source);expect(selectedTrace(renamed,selection)).toBe(source)
  const html=renderToStaticMarkup(<Breakdown spin={spin} />);expect(html).toContain('rotation-expression')
 })
})
