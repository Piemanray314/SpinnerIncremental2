import {calculateResourceRewards} from '../src/game/resourceRewards'
import {slotCalculationV8} from '../src/game/calculationV8'
import {interpretation} from '../src/game/interpretations'
import {freshCombo} from '../src/game/combos'
import {criticalCalculation,leaf} from '../src/game/trace'
import {slotSubtype,subtypeOptions} from '../src/ui/itemFilters'
import type {Landing} from '../src/game/types'
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb'
import {SaveRepository} from '../src/persistence/repository'
import {sourceRecords} from './fixtures/sourceRecords'
import {amount,decimal} from '../src/game/numbers'
import {describe,it,expect,vi} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {freshState,transact,acceptSpin,settleSpin} from '../src/game/engine'
import {UPGRADE,UPGRADE_IDS,V15_UPGRADE_IDS} from '../src/content/upgradeIds'
import {globalCost} from '../src/game/costs'
import {slotchaInputs,slotchaRatings,slotchaTypes,ratingRatio} from '../src/game/slotchaRules'
import {acceptSlotcha,settleSlotcha,generateSlotcha} from '../src/game/slotcha'
import {rerollSlotcha,claimSlotcha} from '../src/game/slotchaChoice'
import {slotchaPrice} from '../src/game/slotchaPricing'
import {rolledValue} from '../src/game/weightedWheel'
import {createSlot,slotCapacity} from '../src/game/entities'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {Shop} from '../src/ui/Shop'
import {Glossary} from '../src/ui/Glossary'
import {SLOTCHA_BASES} from '../src/content/slotcha'
import {validateCatalog} from '../src/content/validation'
function ready(){const s=freshState();s.guide.step=10;s.upgrades[UPGRADE.spinningForSlots]=1;s.slotcha.giftGranted=true;s.pies=s.lifetimePies=amount('1e100');s.rotations=s.lifetimeRotations=amount('1e10');s.scraps=s.lifetimeScraps=amount('1e10');return s}
describe('Slotcha upgrades and Scrap income',()=>{
 it('registers stable category IDs and exact explicitly paid prices',()=>{
  expect(()=>validateCatalog()).not.toThrow();expect(new Set(UPGRADE_IDS).size).toBe(UPGRADE_IDS.length)
  expect(UPGRADE.highQuality).toBe('002000');expect(UPGRADE.slottingForScraps).toBe('000005')
  expect([0,1,2].map(x=>globalCost(UPGRADE.highQuality,x))).toEqual([{scraps:'2'},{scraps:'3'},{scraps:'10'}])
  expect([0,1,2].map(x=>globalCost(UPGRADE.qualityCheck,x))).toEqual([{scraps:'5'},{scraps:'7'},{scraps:'50'}])
  expect(globalCost(UPGRADE.pristine,0)).toEqual({scraps:'2'});expect(globalCost(UPGRADE.cleansing,0)).toEqual({scraps:'5'})
  expect(globalCost(UPGRADE.rngManipulation,0)).toEqual({scraps:'1'});expect(globalCost(UPGRADE.bargain,1)).toEqual({pies:'100000000'})
 })
 it('caps minimum purchases atomically and records actual bulk spending',()=>{
  const s=ready(),bought=transact(s,{type:'buy-global',upgradeId:UPGRADE.qualityCheck,mode:'max'})
  expect(bought.upgrades[UPGRADE.qualityCheck]).toBe(4);expect(bought.upgradeSpending[UPGRADE.qualityCheck]).toEqual({scraps:'1215'})
  const before=structuredClone(bought);expect(()=>transact(bought,{type:'buy-global',upgradeId:UPGRADE.qualityCheck,mode:1})).toThrow('cap');expect(bought).toEqual(before)
  const raised=transact(bought,{type:'buy-global',upgradeId:UPGRADE.highQuality,mode:1}),next=transact(raised,{type:'buy-global',upgradeId:UPGRADE.qualityCheck,mode:1})
  expect(slotchaInputs(next.upgrades)).toMatchObject({qualityMaximum:6,qualityMinimum:6});expect(slotchaRatings(slotchaInputs(next.upgrades),'quality')).toEqual([{value:6,weight:1}])
 })
 it('retains geometric rarity across independent rating bounds and reverses it at level100',()=>{
  const s=ready();s.upgrades[UPGRADE.highQuality]=15;s.upgrades[UPGRADE.qualityCheck]=15;s.upgrades[UPGRADE.pristine]=2;s.upgrades[UPGRADE.cleansing]=3
  let p=slotchaInputs(s.upgrades),quality=slotchaRatings(p,'quality');expect(quality.map(e=>e.value)).toEqual([16,17,18,19,20]);expect(quality.map(e=>e.weight)).toEqual([16,8,4,2,1])
  expect(slotchaRatings(p,'purity').map(e=>e.value)).toEqual([4,5,6,7])
  s.upgrades[UPGRADE.rngManipulation]=100;p=slotchaInputs(s.upgrades);quality=slotchaRatings(p,'quality');expect(ratingRatio(100)).toBe(.5);expect(quality.map(e=>e.weight)).toEqual([.0625,.125,.25,.5,1]);expect(ratingRatio(50)).toBe(1.25)
 })
 it('unlocks exact Scrap tables, keeps four gift types, and renders gated TBA glossary additions',()=>{
  const s=ready();s.pies=s.lifetimePies='1e+30';expect(slotchaTypes(slotchaInputs(s.upgrades))).toHaveLength(4)
  const bought=transact(s,{type:'buy-global',upgradeId:UPGRADE.slottingForScraps,mode:1})
  expect(bought.upgradeSpending[UPGRADE.slottingForScraps]).toEqual({pies:'1000000000000000000'})
  expect(slotchaTypes(slotchaInputs(bought.upgrades)).map(e=>[e.value,e.weight])).toEqual([['pies',4],['rotations',2],['addition',2],['multiplier',2],['scraps',1]])
  expect(SLOTCHA_BASES.scraps).toEqual([{value:'0.015',weight:1},{value:'0.02',weight:1},{value:'0.025',weight:1}])
  const html=renderToStaticMarkup(<Shop state={s} disabled={false} action={()=>{}} openInventory={()=>{}}/>);expect(html).toContain('Slotcha')
  expect(renderToStaticMarkup(<Glossary state={bought}/>)).not.toContain('undefined')
 })
 it('freezes discounted receipts and accepted tables through upgrades and rerolls',()=>{
  const s=ready();s.upgrades[UPGRADE.slottingForScraps]=1;s.upgrades[UPGRADE.highQuality]=15;s.upgrades[UPGRADE.pristine]=15;s.upgrades[UPGRADE.rngManipulation]=100;s.upgrades[UPGRADE.bargain]=3
  s.slotcha.accepted=s.slotcha.settled=2;s.slotcha.freeUsed=1;s.slotcha.paidAttempts=1;s.slotcha.lastSlotId='s5'
  const accepted=acceptSlotcha(s,1000,()=>.99);expect(accepted.slotcha.pending).toMatchObject({version:8,paidRotations:'275',rules:{bargainLevel:3}})
  const roll=accepted.slotcha.pending!;expect(rolledValue(roll.type)).toBe('scraps');expect(rolledValue(roll.quality)).toBe(20)
  const wire=encodeSave(accepted);expect(decodeSave(wire).slotcha.pending).toEqual(roll)
  const bad=structuredClone(wire);bad.slotcha.pending!.quality.e[0][1]*=2;expect(()=>decodeSave(bad)).toThrow()
  const offer=settleSlotcha(accepted,16000);offer.upgrades[UPGRADE.bargain]=7
  const rerolled=rerollSlotcha(offer,20000,()=>.99);expect(rerolled.slotcha.pending).toMatchObject({version:8,paidRotations:'275',paidScraps:'1',rules:{bargainLevel:3}})
  const claimed=claimSlotcha(settleSlotcha(decodeSave(encodeSave(rerolled)),16000),40000);expect(claimed.slots.at(-1)?.definitionId).toBe('scrap');expect(claimed.slotcha.settled).toBe(3)
  expect(slotchaPrice(1,999999)).toEqual({rotations:'1'});expect(slotchaPrice(0,99)).toEqual({free:true})
 })
 it('uses multiplication growth for additive Scrap resource income and settles exactly once',()=>{
  const s=ready();s.upgrades[UPGRADE.economicBoom]=1;const slot=createSlot('s6','scrap');slot.baseValue='0.02';s.slots.push(slot);s.nextSlot=7;s.inventory.push('s1');s.wheels[0].slots[0]='s6';s.wheels[0].level=2;s.wheels[0].lastUpgradeCost='1100'
  expect(slotCapacity(slot)).toBe(1)
  let draw=0;const accepted=acceptSpin(s,1000,()=>draw++%2?.99:0),spin=accepted.pending!
  // Intrinsic=.02 +(.02/100)*1=.0202; wheel true2; Boom1.2 => .04848. Travel never gives Scraps.
  expect(spin.calculationVersion).toBe(20);expect(spin.scraps?.value).toBe('0.04848');expect(spin.scraps?.unit).toBe('scraps');expect(spin.rotations.value).toBe('3.125')
  const restored=decodeSave(encodeSave(accepted));expect(restored.pending).toEqual(spin)
  const done=settleSpin(restored,4000);expect(done.scraps).toBe('10000000000.04848');expect(done.lifetimeScraps).toBe('10000000000.04848');expect(settleSpin(done,999999)).toBe(done)
 })
 it('preserves schema19 progress and old unclaimed receipts while adding zero-level new records',()=>{
  const s=ready();const old={...generateSlotcha(4,1000,()=>.3),version:5 as const,attempt:0,paidScraps:'0',paidRotations:'1304'}
  s.slotcha={...s.slotcha,freeUsed:1,paidAttempts:3,accepted:4,settled:3,lastSlotId:'s5',offer:old};const wire=encodeSave(s)
  Object.assign(wire,{version:19});delete (wire as {wheelcha?:unknown}).wheelcha;for(const id of UPGRADE_IDS)if(!V15_UPGRADE_IDS.some(v=>v===id)){delete (wire.upgrades as Record<string,unknown>)[id];delete (wire.upgradeSpending as Record<string,unknown>)[id]}
  const loaded=decodeSave(wire);expect(loaded.version).toBe(freshState().version);expect(loaded.revision).toBe(s.revision+10);expect(loaded.slotcha.offer).toEqual(old);expect(loaded.slots).toEqual(s.slots);expect(loaded.upgrades[UPGRADE.highQuality]).toBe(0)
  const rerolled=rerollSlotcha(loaded,20000,()=>.3);expect(rerolled.slotcha.pending).toMatchObject({version:5,paidRotations:'1304'})
  expect(decodeSave(encodeSave(rerolled)).slotcha.pending).toEqual(rerolled.slotcha.pending)
 })
})

it('archives both source19 checkpoints atomically, refuses newer backups, and retries migration once',async()=>{
 const factory=new IDBFactory(),repo=new SaveRepository(factory,'slotcha20');await repo.open()
 const db=await new Promise<IDBDatabase>(resolve=>{const r=factory.open('slotcha20',1);r.onsuccess=()=>resolve(r.result)})
 const write=(key:string,value:unknown)=>new Promise<void>((resolve,reject)=>{const tx=db.transaction('saves','readwrite');tx.objectStore('saves').put(value,key);tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error)})
 const read=(key:string)=>new Promise<unknown>(resolve=>{const r=db.transaction('saves').objectStore('saves').get(key);r.onsuccess=()=>resolve(r.result)})
 const raw={...sourceRecords(encodeSave(ready())),version:19}
 try{
  await write('current',raw);await write('backup',{...raw,version:freshState().version+1});expect(await repo.load()).toMatchObject({kind:'blocked',checkId:'SAVE_NEWER'});expect(await read('current')).toEqual(raw)
  await write('backup',raw);const put=IDBObjectStore.prototype.put,spy=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value,key){if(key==='backup')throw Error('fixture disk failure');return put.call(this,value,key)})
  try{await expect(repo.load()).rejects.toThrow('fixture disk failure')}finally{spy.mockRestore()}
  expect(await read('current')).toEqual(raw);expect(await read('backup')).toEqual(raw);expect(await read('pre-slotcha-upgrades-v20')).toBeUndefined()
  const loaded=await repo.load();expect(loaded).toMatchObject({kind:'ready',state:{version:freshState().version,revision:raw.revision+10}});expect(await read('pre-slotcha-upgrades-v20')).toEqual({current:raw,backup:raw});expect(await repo.load()).toEqual(loaded)
 }finally{db.close();repo.close()}
})

it('keeps Scrap support order, logged multipliers, true wheel scaling and travel separate',()=>{
 const u=freshState().upgrades,inputs={unlocked:false,strongo:0,congo:0,scaling:0}
 function landing(id:string,operation:'resource'|'add'|'multiply',base:string,level=0):Landing{
  const effect=operation==='resource'?{type:operation,currency:'scraps',value:base}as const:{type:operation,target:'scraps',value:base}as const
  const type=operation==='resource'?'Resource':'Support',calculation=slotCalculationV8({id,level:1,quality:1,purity:1},{effect,levelRule:'none'},level,type,u,'scraps')
  return{wheelId:'w-'+id,wheelDefinitionId:'frozen',wheelName:id,wheelColor:'#fff',wheelLevel:level,wheelType:type,wheelQuality:1,wheelPurity:1,slotId:id,slotDefinitionId:'frozen',slotName:id,slotLevel:1,slotTier:1,slotQuality:1,slotPurity:1,slotColor:'brown',combo:{previous:freshCombo(),color:null,count:0,calculation:leaf('1','No Combo','w-'+id,'pies','factor','global','combo.scale')},index:0,positionCount:1,from:0,to:0,travel:1080,effect,levelRule:'none',operation,currency:'scraps',base,value:calculation.value,calculation,critical:criticalCalculation('w-'+id,0,u,.99)}
 }
 const r=landing('r','resource','0.02',2),a=landing('a','add','5'),m=landing('m','multiply','100')
 const forward=calculateResourceRewards([r,a,m],inputs,u),reverse=calculateResourceRewards([r,m,a],inputs,u)
 expect(forward.scraps.value).toBe('15.12');expect(reverse.scraps.value).toBe('5.12') // (.02*2+5)*3 versus .02*2*3+5
 expect(forward.rotations.value).toBe('9');expect(forward.pies.value).toBe('0')
 expect(slotSubtype(createSlot('s99','scrap'))).toBe('scraps');expect(subtypeOptions('Resource')).toContain('scraps')
})
it('preserves an accepted Play14 through schema19 migration and settles its original payout once',()=>{
 const s=ready(),accepted=acceptSpin(s,1000,()=>.3),spin=accepted.pending!
 spin.calculationVersion=14;for(const landing of spin.landings)delete landing.wheelBaseCriticalChance;delete spin.feeds;delete spin.muffins;delete spin.scraps;Object.assign(spin,interpretation(14).rewards(spin.landings,spin.comboUpgrades,spin.upgrades,spin.comboRotations))
 const expected=structuredClone(spin),raw={...sourceRecords(encodeSave(accepted)),version:19},loaded=decodeSave(raw)
 expect(loaded.pending).toEqual(expected);expect(loaded.version).toBe(freshState().version)
 const done=settleSpin(loaded,4000);expect(done.pies).toBe(amount(decimal(s.pies).plus(expected.pies.value)));expect(done.scraps).toBe(s.scraps);expect(settleSpin(done,999999)).toBe(done)
})
