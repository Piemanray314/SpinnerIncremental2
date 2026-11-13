import {settleAndClaim} from './slotchaHelpers'
import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { vi } from 'vitest'
import v14 from './fixtures/v14.json'
import { acceptSpin, freshState, settleSpin, transact } from '../src/game/engine'
import { comboInputs, comboOutcome, freshCombo } from '../src/game/combos'
import { UPGRADE } from '../src/content/upgradeIds'
import { comboOutcome as oldComboOutcome } from '../src/game/combosV1'
import { decodeSave, encodeSave } from '../src/persistence/codec'
import { SaveRepository } from '../src/persistence/repository'
import { WheelView } from '../src/ui/WheelView'
import { SLOT_COLORS } from '../src/content/slotColors'
import { formatNumber, wheelLabelOptions } from '../src/presentation/numbers'
import { UPGRADES } from '../src/content/upgrades'
import { slotchaDuration } from '../src/game/slotchaTiming'
import { acceptSlotcha } from '../src/game/slotcha'
import { amount, decimal } from '../src/game/numbers'
import { findTrace } from '../src/game/explanation'

function unlocked() {
 let state=freshState();state.guide={step:10,welcomeDismissed:true};state.pies=state.lifetimePies='10000000';state.rotations=state.lifetimeRotations='10000000'
 state=transact(state,{type:'buy-global',upgradeId:UPGRADE.anotherOne,mode:1});state=transact(state,{type:'buy-global',upgradeId:UPGRADE.multipliers,mode:1})
 state=transact(state,{type:'add-wheel',wheelId:'add'});state=transact(state,{type:'add-wheel',wheelId:'multiply'});state=transact(state,{type:'swap',wheelId:'add',position:0,inventorySlotId:'s6'});state=transact(state,{type:'swap',wheelId:'multiply',position:0,inventorySlotId:'s7'})
 state=transact(state,{type:'buy-global',upgradeId:UPGRADE.comboGamer,mode:1})
 return state
}
function randoms(samples:number[]) {let i=0;return()=>samples[i++%samples.length]}
function spin(state:ReturnType<typeof freshState>,samples=[.05,.99,.05,.99,.05,.99]) {return settleSpin(acceptSpin(state,1000,randoms(samples)),3000)}
async function database(){const factory=new IDBFactory(),repo=new SaveRepository(factory,'touchups-v15');await repo.open();const db=await new Promise<IDBDatabase>(resolve=>{const r=factory.open('touchups-v15',1);r.onsuccess=()=>resolve(r.result)});const write=(key:string,value:unknown)=>new Promise<void>(resolve=>{const t=db.transaction('saves','readwrite');t.objectStore('saves').put(value,key);t.oncomplete=()=>resolve()});const read=(key:string)=>new Promise<unknown>(resolve=>{const r=db.transaction('saves').objectStore('saves').get(key);r.onsuccess=()=>resolve(r.result)});return{factory,repo,db,write,read}}

describe('slot palettes and wheel precision',()=>{
 it('uses owned slot palettes in Play and Build without alternating frame tones',()=>{
  const state=freshState();state.slots[0].color='purple';state.slots[1].color='black'
  for(const editor of [false,true]){const html=renderToStaticMarkup(createElement(WheelView,{state,wheel:state.wheels[0],editor}));expect(html).toContain('--slot-color:'+SLOT_COLORS.purple);expect(html).toContain('--slot-color:'+SLOT_COLORS.black);expect(html).toContain('--slot-ink:#f4eee2');expect(html).not.toContain('slot-tone-')}
 })
 it.each([['0.123456','0.123'],['1.23456','1.23'],['9','9'],['9.01','9'],['12.345','12.3'],['99','99'],['99.1','99'],['100.5','101'],['1234567','1.23e+6']])('rounds %s consistently to %s without changing the amount',(input,output)=>{expect(formatNumber(input,wheelLabelOptions(input))).toBe(output);expect(amount(input)).toBe(input)})
})
describe('retained starter and grant provenance',()=>{
 it('retains provenance but permits eligible unequipped starter and grant disposal',()=>{
  let state=unlocked();state.upgrades[UPGRADE.spinningForSlots]=1
  expect(state.slots.every(s=>s.scrapProtected)).toBe(true);expect(state.wheels.every(w=>w.scrapProtected)).toBe(true)
  state=transact(state,{type:'remove-slot',wheelId:'add',position:0})
  for(const id of ['s5','s6'])expect(transact(state,{type:'scrap',kind:'slot',id,confirmedCount:id==='s6'?2:undefined}).slots.some(s=>s.id===id)).toBe(false)
  expect(decodeSave(encodeSave(state))).toEqual(state)
 })
 it('keeps new Slotcha acquisitions scrap eligible while leaving the starter spare intact',()=>{
  let state=unlocked();state.upgrades[UPGRADE.spinningForSlots]=1
  state=acceptSlotcha(state,1000,()=>.1);state=settleAndClaim(state,slotchaDuration(state.slotcha.pending!));const acquired=state.slots.at(-1)!
  expect(acquired.scrapProtected).toBe(false);const done=transact(state,{type:'scrap',kind:'slot',id:acquired.id});expect(done.slots.some(s=>s.id===acquired.id)).toBe(false);expect(done.slots.find(s=>s.id==='s5')!.scrapProtected).toBe(true)
 })
})
describe('format-9 criticals, combos and flat rotations',()=>{
 it('keeps the first combo flat and grows later matches without multiplying 1.1',()=>{
  const inputs={unlocked:true,strongo:0,congo:0,scaling:0}
  expect(comboOutcome('w',freshCombo(),'brown',inputs).calculation.value).toBe('1')
  for(const [prior,value] of [[0,'1.1'],[1,'1.2'],[2,'1.3'],[99,'2']] as const)expect(comboOutcome('w',{color:'brown',count:prior},'brown',inputs).calculation.value).toBe(value)
  expect(comboOutcome('w',{color:'brown',count:2},'brown',{...inputs,strongo:2,scaling:100}).calculation.value).toBe('2.3') // 1.1 + 0.3 × 2²
  expect(oldComboOutcome('w',{color:'brown',count:1},'brown',inputs).calculation.value).toBe('2.2')
 })
 it('prevents criticals on empty landings even above 100% chance, without dropping random draws',()=>{
  const state=unlocked();state.upgrades[UPGRADE.luckyWheels]=50
  for(const w of state.wheels){w.level=201} // pure acceptance fixture; payments are irrelevant to this calculation
  let draws=0;const values=[.05,0,.3,0,.3,0]
  const pending=acceptSpin(state,1000,()=>values[draws++]);expect(draws).toBe(6)
  expect(pending.pending!.landings.map(l=>l.critical.hits)).toEqual([3,0,0]);expect(pending.pending!.landings.slice(1).map(l=>l.critical.chance)).toEqual([0,0])
  expect(pending.pending!.globalMultiplier.value).toBe('8')
 })
 it('charges 1000 rotations once, requires combos, and adds capped counts after all multipliers',()=>{
  const locked=freshState();locked.guide.step=10;locked.rotations=locked.lifetimeRotations='1000';expect(()=>transact(locked,{type:'buy-global',upgradeId:UPGRADE.comboRotations,mode:1})).toThrow()
  const state=unlocked(),cost=UPGRADES.find(u=>u.id===UPGRADE.comboRotations)!.cost
  expect(cost).toEqual({kind:'list',prices:[{rotations:'1000'}]})
  const purchased=transact(state,{type:'buy-global',upgradeId:UPGRADE.comboRotations,mode:1})
  expect(decimal(state.rotations).minus(purchased.rotations).toString()).toBe('1000');expect(purchased.upgradeSpending[UPGRADE.comboRotations]).toEqual({rotations:'1000'})
  for(const w of purchased.wheels){const slot=purchased.slots.find(s=>s.id===w.slots[0])!;w.combo={color:slot.color,count:50}}
  const without={...purchased,upgrades:{...purchased.upgrades,[UPGRADE.comboRotations]:0}},a=acceptSpin(without,1000,randoms([.05,.99,.05,.99,.05,.99])),b=acceptSpin(purchased,1000,randoms([.05,.99,.05,.99,.05,.99]))
  expect(a.pending!.pies.value).toBe(b.pending!.pies.value);expect(a.pending!.pies.value).toBe('41.208') // (1+2.4)×1.515 × 2³
  expect(amount(decimal(b.pending!.rotations.value).minus(a.pending!.rotations.value))).toBe('30')
  expect(findTrace(b.pending!.rotations,t=>t.term==='combo.rotationsSum')!.value).toBe('30')
  expect(decodeSave(encodeSave(b))).toEqual(b)
  const done=settleSpin(b,3000);expect(settleSpin(done,99999)).toBe(done)
 })
 it('freezes the new rotation unlock at acceptance and applies all wheels independently',()=>{
  const s=spin(unlocked()),pending=acceptSpin(s,1000,randoms([.05,.99,.05,.99,.05,.99]))
  const bought=transact(pending,{type:'buy-global',upgradeId:UPGRADE.comboRotations,mode:1});expect(bought.pending).toEqual(pending.pending)
  const next=acceptSpin(settleSpin(bought,3000),2000,randoms([.05,.99,.05,.99,.3,.99]))
  expect(findTrace(next.pending!.rotations,t=>t.term==='combo.rotationsSum')!.value).toBe('4') // two occupied wheels at Combo 2, one empty
  expect(comboInputs(next.upgrades).unlocked).toBe(true)
 })
})
describe('schema-14 preserving transition',()=>{
 it('preserves accepted old combos and empty-slot criticals while adding protection and zero new purchases',()=>{
  for(const raw of [v14.occupied,v14.empty]){
   const state=decodeSave(raw);expect(state.version).toBe(freshState().version);expect(state.revision).toBe(raw.revision+17)
   expect(state.pending!.calculationVersion).toBe(8);expect(state.pending!.pies.value).toBe(amount(raw.pending.r[0][0]+'e'+raw.pending.r[0][1]))
   expect(state.upgrades[UPGRADE.comboRotations]).toBe(0);expect(state.upgradeSpending[UPGRADE.comboRotations]).toEqual({})
   expect(state.slots.slice(0,6).every(s=>s.scrapProtected)).toBe(true);expect(state.wheels.every(w=>w.scrapProtected)).toBe(true)
   expect(decodeSave(encodeSave(state))).toEqual(state)
   const done=settleSpin(state,3000);expect(settleSpin(done,99999)).toBe(done)
  }
  expect(decodeSave(v14.empty).pending!.landings.slice(1).some(l=>l.slotId===null&&l.critical.hits>0)).toBe(true)
 })
 it('conservatively protects ambiguous legacy grant matches without recreating missing starters',()=>{
  const raw=structuredClone(v14.fresh),original=raw.slots.find(s=>s.d==='add2')!
  raw.slots=raw.slots.filter(s=>s.i!=='s5');raw.inventory=raw.inventory.filter(id=>id!=='s5')
  const candidate={...original,i:'s8',n:'Different Name'},rated={...original,i:'s9',q:2}
  raw.slots.push(candidate,rated);raw.inventory.push('s8','s9');raw.nextSlot=10
  raw.slots.find(s=>s.d==='times2')!.b=['1.5',0]
  const state=decodeSave(raw)
  expect(state.slots.some(s=>s.id==='s5')).toBe(false)
  expect(state.slots.find(s=>s.id==='s8')!.scrapProtected).toBe(true)
  expect(state.slots.find(s=>s.id==='s9')!.scrapProtected).toBe(false)
  expect(state.slots.find(s=>s.id==='s7')!.scrapProtected).toBe(true)
 })
 it('archives the original pair and rolls back a failed transition without resetting progress',async()=>{
  const x=await database();try{
   await x.write('current',v14.occupied);await x.write('backup',v14.fresh)
   const put=IDBObjectStore.prototype.put,fault=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value,key){if(key==='backup')throw Error('fixture failure');return put.call(this,value,key)})
   try{await expect(x.repo.load()).rejects.toThrow('fixture failure')}finally{fault.mockRestore()}
   expect(await x.read('current')).toEqual(v14.occupied);expect(await x.read('pre-item-protection-v15')).toBeUndefined()
   const result=await x.repo.load();expect(result.kind).toBe('ready');expect(await x.read('pre-item-protection-v15')).toEqual({current:v14.occupied,backup:v14.fresh});expect(await x.repo.load()).toEqual(result)
  }finally{x.db.close();x.repo.close()}
 })
 it('rejects missing protection metadata and invalid frozen reward unlocks',()=>{
  const wire=encodeSave(unlocked());delete (wire.slots[0] as {z?:boolean}).z;expect(()=>decodeSave(wire)).toThrow()
  const pending=encodeSave(acceptSpin(spin(unlocked()),1000,randoms([.05,.99,.05,.99,.05,.99])));pending.pending!.z=true
  expect(()=>decodeSave(pending)).toThrow('rewards disagree')
 })
})