import {slotCalculationV7} from '../src/game/calculationV7'
import {fullBuild,payingRandom} from './fixtures/build'
import {slotCalculationV5} from '../src/game/calculationV5'
import {calculateResourceRewards as retainedRewards} from '../src/game/resourceRewardsV1'
import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {freshState,acceptSpin,settleSpin,transact} from '../src/game/engine'
import {createSlot} from '../src/game/entities'
import {calculateResourceRewards} from '../src/game/resourceRewards'
import {slotCalculationV6,wheelScaling} from '../src/game/calculationV6'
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
 const type=operation==='resource'?'Resource':'Support',calculation=slotCalculationV6({id,level:1,quality:1,purity:1},{effect,levelRule:'none'},level,type,upgrades,currency)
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
 it('keeps additive support production outside the log',()=>{
  const r=landing('r','resource','2'),a=landing('a','add','5',1)
  const result=calculateResourceRewards([r,a],inputs,upgrades),expected='9'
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
  expect(spin.calculationVersion).toBe(20);const resource='8',expected=amount(decimal(resource).plus('3.125'))
  expect(spin.rotations.value).toBe(expected);validateSpinSnapshot(spin)
  const semantic=(t:typeof spin.rotations)=>{expect(t.term).not.toBe('literal');t.children.forEach(semantic)};semantic(spin.rotations)
  const changed=transact(accepted,{type:'gui-scale',percent:100});expect(changed.pending).toEqual(spin)
  const loaded=decodeSave(encodeSave(changed));expect(loaded.pending).toEqual(spin);const done=settleSpin(loaded,3000);expect(done.rotations).toBe(amount(decimal(s.rotations).plus(expected)));expect(settleSpin(done,999999)).toBe(done)
  const renamed=structuredClone(spin);for(const l of renamed.landings)l.wheelName='Changed Copy';const source=findTrace(renamed.rotations,t=>t.term==='resource.compression')!;source.label='Completely Different';validateSpinSnapshot(renamed)
  const selection=selectionFor(renamed,source);expect(selectedTrace(renamed,selection)).toBe(source)
  const html=renderToStaticMarkup(<Breakdown spin={spin} />);expect(html).toContain('rotation-expression')
 })
})


describe('per-wheel rotation explanations',()=>{
 const text=(html:string)=>html.replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/\s/g,'')
 function render(landings:Landing[]){
  const result=calculateResourceRewards(landings,inputs,upgrades)
  const spin={...acceptSpin(freshState(),1000,()=>.3).pending!,landings,...result}
  const before=JSON.stringify(spin)
  const html=renderToStaticMarkup(<Breakdown spin={spin} />)
  expect(JSON.stringify(spin)).toBe(before)
  return {html:html.slice(html.indexOf('data-testid="rotation-expression"')),spin}
 }
 it('keeps wheel contributions separate but collapses each logarithmic factor',()=>{
  const {html,spin}=render([landing('r','resource','10',2),landing('a','add','5'),landing('m','multiply','100'),landing('b','add','7'),landing('n','multiply','10')])
  // Independently: travel15 + 10*2*(1+log10(100*10)) + 5*(1+log10(100*10)) + 7*(1+log10(10)) =129.
  expect(spin.rotations.value).toBe('129')
  expect(html.match(/data-source-wheel=/g)).toHaveLength(3)
  expect(text(html)).toContain('(20×4)')
  expect(text(html)).toContain('(5×4)')
  expect(text(html)).toContain('(7×2)')
  expect(text(html)).toContain('129rotations')
  expect(html).not.toContain('<sub>')
  expect(text(html)).not.toContain('r:');expect(text(html)).not.toContain('a:')
  expect(html).toContain('Expand r: Upgrades');expect(html).toContain('Expand a: Upgrades')
 })
 it('keeps neutral sources separate with no redundant multipliers',()=>{
  const {html,spin}=render([landing('r','resource','10'),landing('a','add','5')])
  expect(spin.rotations.value).toBe('21') // six travel + ten + five
  expect(text(html)).toContain('(6+(10+5))=21rotations')
  expect(html).not.toContain('<sub>')
  expect(html).toContain('Expand r: Base');expect(html).toContain('Expand a: Base')
 })
 it('uses source identities even with duplicate names and changed trace labels',()=>{
  const ls=[landing('r','resource','10',2),landing('a','add','5'),landing('m','multiply','100')]
  ls.forEach(l=>{l.wheelName='Same Name'})
  const {html,spin}=render(ls)
  const change=(t:typeof spin.rotations)=>{t.label='Misleading Copy';t.children.forEach(change)}
  change(spin.rotations)
  const renamed=renderToStaticMarkup(<Breakdown spin={spin} />)
  expect(html).toContain('data-source-wheel="w-r"');expect(html).toContain('data-source-wheel="w-a"')
  expect(renamed).not.toContain('Misleading Copy')
  expect(renamed).toContain('data-source-wheel="w-a"')
 })
})


it('preserves accepted Play12 support credits while new Play13 additions use raw wheel scaling',()=>{
 const state=fullBuild();for(const slot of state.slots.slice(0,4)){slot.definitionId='rotation';slot.baseValue='10'}
 const accepted=acceptSpin(state,1000,payingRandom(.3,.99)),old=structuredClone(accepted.pending!)
 old.calculationVersion=12;for(const landing of old.landings)delete landing.wheelBaseCriticalChance;delete old.feeds;delete old.muffins;delete old.scraps
 for(const l of old.landings){if(!l.slotId||!l.effect)continue;l.calculation=slotCalculationV5({id:l.slotId,level:l.slotLevel,quality:l.slotQuality!,purity:l.slotPurity!},{effect:l.effect,levelRule:l.levelRule},l.wheelLevel,l.wheelType!,old.upgrades,l.currency);l.value=l.calculation.value}
 Object.assign(old,retainedRewards(old.landings,old.comboUpgrades!,old.upgrades,old.comboRotations));accepted.pending=old
 const restored=decodeSave(encodeSave(accepted));expect(restored.pending).toEqual(old)
 expect(settleSpin(restored,4000).rotations).toBe(amount(decimal(state.rotations).plus(old.rotations.value)))
 const current=acceptSpin(state,1000,payingRandom(.3,.99));expect(current.pending!.calculationVersion).toBe(20)
 expect(decodeSave(encodeSave(current)).pending).toEqual(current.pending)
 expect(current.pending!.rotations.value).not.toBe(old.rotations.value)
})


it('aligns true Economic Boom production with the wheel label and excludes it from log factors',()=>{
 const u={...upgrades,[UPGRADE.economicBoom]:2},r=landing('resource','resource','20',3),m=landing('support','multiply','100')
 r.calculation=slotCalculationV7({id:'resource',level:1,quality:1,purity:1},{effect:r.effect!,levelRule:'none'},3,'Resource',u,'rotations');r.value=r.calculation.value
 const result=calculateResourceRewards([r,m],inputs,u)
 // 20 * (1+.5*3) * (1+.2*2) =70; 70*(1+log10(100)) +6 travel =216.
 expect(r.value).toBe('70');expect(findTrace(result.rotations,t=>t.term==='resource.trueProduction')!.value).toBe(r.value)
 expect(findTrace(result.rotations,t=>t.term==='resource.otherScales')!.value).toBe('100')
 expect(result.rotations.value).toBe('216')
})
