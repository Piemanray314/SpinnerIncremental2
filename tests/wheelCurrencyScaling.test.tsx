import {sourceRecords} from './fixtures/sourceRecords'
import {acceptFormat11 as acceptSpin} from './fixtures/format11'
import {wheelScaling as wheelMultiplier,slotCalculationV4} from '../src/game/calculationV4'
import {slotDefinition,slotEffect} from '../src/game/entities'
import {describe,it,expect} from 'vitest'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {freshState,settleSpin} from '../src/game/engine'
import {createSlot} from '../src/game/entities'
const slotCalculation=(slot:Parameters<typeof slotCalculationV4>[0]&{definitionId:string;baseValue:string},level:number,upgrades:Parameters<typeof slotCalculationV4>[4],currency:'pies'|'rotations'='pies',type:Parameters<typeof slotCalculationV4>[3]='Resource')=>slotCalculationV4(slot,{...slotDefinition(slot),effect:slotEffect(slot)},level,type,upgrades,currency)
import {slotCalculationV3} from '../src/game/calculationV3'
import {calculateWithCombos} from '../src/game/combos'
import {UPGRADE} from '../src/content/upgradeIds'
import {decodeSave,encodeSave} from '../src/persistence/codec'
import {validateSpinSnapshot} from '../src/game/snapshots'
import {WheelProduction} from '../src/ui/WheelProduction'
const safeRandom=()=>{let i=0;return()=>i++%2?.99:0}
// Historical Level2 wheel: paid300 then400 under wheel-5.
const ready=()=>{const s=freshState();s.guide.step=10;s.lifetimeRotations='10000';s.rotations='9300';Object.assign(s.wheels[0],{level:2,priceRevision:'wheel-5',lastUpgradeCost:'400'});return s}
describe('currency-specific non-support wheel scaling',()=>{
 it('compounds pies ×2 and non-pies ×1.5 per level, keeping support ×1.4',()=>{
  for(const [level,pies,other,support]of [[0,'1','1','1'],[1,'2','1.5','1.4'],[2,'4','2.25','1.96'],[3,'8','3.375','2.744']]as const){
   expect(wheelMultiplier(level,'Resource','pies')).toBe(pies);expect(wheelMultiplier(level,'Resource','rotations')).toBe(other);expect(wheelMultiplier(level,'Resource','scraps')).toBe(other)
   for(const currency of ['pies','rotations']as const)expect(wheelMultiplier(level,'Support',currency)).toBe(support)
  }
 })
 it('keeps individual upgrades and ordered support calculations independent of labels',()=>{
  const s=freshState(),slot=createSlot('resource','rotation');slot.baseValue='2';s.upgrades[UPGRADE.economicBoom]=1
  expect(slotCalculation(slot,2,s.upgrades).value).toBe('5.4') // 2 × 1.2 × 1.5²
  const pie=createSlot('pie','pie3');s.upgrades[UPGRADE.tastyPies]=2;s.upgrades[UPGRADE.scrumptiousPies]=1
  expect(slotCalculation(pie,2,s.upgrades).value).toBe('48') // (3+2) × 2 × 1.2 × 2²
  const add=createSlot('support','add2');expect(slotCalculation(add,2,s.upgrades,'rotations','Support').value).toBe('4.704') // 2.4 × 1.4²
 })
 it('pays scaled resource rotations plus unchanged physical rotations and settles once across reload',()=>{
  const s=ready(),rotation=createSlot('s6','rotation');rotation.baseValue='2';s.slots.push(rotation);s.nextSlot=7;s.inventory.push('s1');s.wheels[0].slots[0]='s6'
  const accepted=acceptSpin(s,1000,safeRandom()),spin=accepted.pending!;expect(spin.calculationVersion).toBe(11)
  expect(spin.landings[0].value).toBe('4.5');expect(spin.rotations.value).toBe('7.625') // 2×1.5² + 1125°/360
  const loaded=decodeSave(encodeSave(accepted));expect(loaded.pending).toEqual(spin)
  const done=settleSpin(loaded,3000);expect(done.lifetimeRotations).toBe('10007.625');expect(settleSpin(done,99999)).toBe(done)
 })
 it('preserves format-10 accepted payouts through schema-16 transition and definition/name changes',()=>{
  const s=ready(),rotation=createSlot('s6','rotation');rotation.baseValue='2';s.slots.push(rotation);s.nextSlot=7;s.inventory.push('s1');s.wheels[0].slots[0]='s6'
  const accepted=acceptSpin(s,1000,safeRandom()),old=accepted.pending!;old.calculationVersion=10;for(const landing of old.landings)delete landing.wheelBaseCriticalChance;delete old.feeds;delete old.muffins
  for(const l of old.landings){l.calculation=slotCalculationV3({id:l.slotId!,level:l.slotLevel,quality:l.slotQuality!,purity:l.slotPurity!},{effect:l.effect!,levelRule:l.levelRule},l.wheelLevel,l.wheelType!,old.upgrades,l.currency);l.value=l.calculation.value;l.slotDefinitionId='removed-historical-content';l.slotName='Renamed historical resource'}
  Object.assign(old,calculateWithCombos(old.landings,old.comboUpgrades!,old.comboRotations));validateSpinSnapshot(old)
  expect(old.rotations.value).toBe('11.125') // old 2×2² + physical 3.125
  const raw={...sourceRecords(encodeSave(accepted)),version:16};delete (raw as {wheelScrapUnlocked?:boolean}).wheelScrapUnlocked
  const loaded=decodeSave(raw);expect(loaded.pending).toEqual(old);expect(loaded.revision).toBe(accepted.revision+13)
  expect(settleSpin(loaded,3000).lifetimeRotations).toBe('10011.125');expect(loaded.wheels[0].level).toBe(2)
 })
 it('rejects unknown future calculations and clearly labels both resource production factors',()=>{
  const s=acceptSpin(ready(),1000,safeRandom()),wire=encodeSave(s);Object.assign(wire.pending!,{v:21});expect(()=>decodeSave(wire)).toThrow('newer')
  const html=renderToStaticMarkup(createElement(WheelProduction,{level:1,to:2,type:'Resource'}));expect(html).toContain('Pies');expect(html).toContain('Non-Pie Resources');expect(html).toContain('1.5');expect(html).toContain('2')
 })
})
