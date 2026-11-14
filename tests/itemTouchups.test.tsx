import {collectionMetadata} from '../src/ui/collectionMetadata'
import {settleAndClaim} from './slotchaHelpers'
import { describe,it,expect,vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { IDBFactory,IDBObjectStore } from 'fake-indexeddb'
import { capacityFor } from '../src/game/itemMath'
import { freshState,transact,acceptSpin,settleSpin } from '../src/game/engine'
import { acceptSlotcha } from '../src/game/slotcha'
import { slotchaPhase,slotchaDuration } from '../src/game/slotchaTiming'
import { generatedSlotName } from '../src/game/slotNames'
import { SLOT_COLOR_WEIGHTS } from '../src/content/slotNames'
import { weightedChoice } from '../src/game/weightedWheel'
import { UPGRADE } from '../src/content/upgradeIds'
import { createSlot } from '../src/game/entities'
import { screenUnread } from '../src/game/notifications'
import { decodeArchivedSave as decodeSave,encodeSave } from '../src/persistence/codec'
import { SaveRepository } from '../src/persistence/repository'
import { ratingMatches,slotSubtype,matchesWheelFilters,defaultFilters } from '../src/ui/itemFilters'
import { SlotList } from '../src/ui/SlotList'
import { WheelList } from '../src/ui/WheelList'
import { ClearNotifications } from '../src/ui/ClearNotifications'
import v10 from './fixtures/v10.json'
const samples=(values:number[])=>{let i=0;return()=>values[i++%values.length]}
const unlocked=()=>{const state=freshState();state.upgrades[UPGRADE.spinningForSlots]=1;return state}

describe('capacity clamp and approved overflow transition',()=>{
 it('clamps the whole logarithmic term before multiplying ratings for every slot type',()=>{
  for(const kind of ['resource','add','multiply'] as const)for(const base of ['0.1','1','2','2.5','3'])expect(capacityFor(base,kind,4,9)).toBe(6)
  expect(capacityFor('100','resource',4,9)).toBe(12)
  expect(capacityFor('12','add',4,9)).toBe(12);expect(capacityFor('12','multiply',4,9)).toBe(24)
  expect(capacityFor('1','resource',2,3)).toBe(3)
 })
 it('preserves positions while returning overflow in order with all owned stats intact',()=>{
  const state=decodeSave(v10.overCapacity)
  expect(state.version).toBe(freshState().version);expect(state.revision).toBe(v10.overCapacity.revision+24)
  expect(state.wheels.map(w=>w.slots)).toEqual([['s1','s2',null,null],[null,null,null,null,null],['s7',null,null,null,null,null]])
  expect(state.inventory).toEqual(['s5','s3','s4','s6'])
  expect(state.slots.map(s=>[s.id,s.level,s.quality,s.purity,s.baseValue,s.name,s.color])).toEqual(v10.overCapacity.slots.map(s=>[s.i,s.l,s.q,s.p,String(Number(s.b[0])*10**Number(s.b[1])),s.n,s.c]))
  expect(state.upgradeSpending).toEqual(decodeSave(v10.pending).upgradeSpending)
  expect(decodeSave(encodeSave(state))).toEqual(state)
 })
 it('keeps accepted Play payouts and legacy 12-second Slotcha results independent of the rebuilt loadout',()=>{
  const state=decodeSave(v10.pending)
  expect(state.pending?.pies.value).toBe('33.3312')
  expect(slotchaDuration(state.slotcha.pending!)).toBe(12000)
  expect(settleAndClaim(state,11999)).toBe(state)
  const granted=settleAndClaim(state,12000)
  expect(granted.slots.at(-1)).toMatchObject({id:'s8',name:'Pie Slot',color:'brown',baseValue:'4'})
  const done=settleSpin(granted,3000)
  expect(done.pies).toBe('33.3312');expect(done.rotations).toBe('10.225')
  expect(settleAndClaim(done,99999)).toBe(done)
 })
 it('rejects an invalid old capacity budget before repair can conceal it',()=>{
  const bad=structuredClone(v10.overCapacity);bad.slots[0].b=['1',2]
  expect(()=>decodeSave(bad)).toThrow(/exceeds its capacity/)
  const current=encodeSave(freshState());current.slots[0].q=4;current.slots[0].p=9
  expect(()=>decodeSave(current)).toThrow(/exceeds its capacity/)
 })
})
describe('weighted cosmetics and frozen slot naming',()=>{
 it('has exact 10×7, 4, 1, 1 color weights and includes the final rare color',()=>{
  const counts:Record<string,number>={}
  for(let i=0;i<76;i++){const color=weightedChoice(SLOT_COLOR_WEIGHTS,()=>(i+.5)/76);counts[color]=(counts[color]??0)+1}
  expect(counts).toEqual({red:10,orange:10,yellow:10,green:10,blue:10,purple:10,brown:10,gray:4,white:1,black:1})
  expect(weightedChoice(SLOT_COLOR_WEIGHTS,()=>1-Number.EPSILON)).toBe('black')
 })
 it('uses upper-bound rating bands including non-square products',()=>{
  expect(generatedSlotName(1,1,'1','red',0,'pies')).toBe('Useless Sussy Wild Pie Slot')
  expect(generatedSlotName(2,2,'2','orange',4,'addition')).toBe('Garbage Slimy Tacky Addition Slot')
  expect(generatedSlotName(2,3,'1.5','blue',0,'rotations')).toBe('Terrible Stinky Fluffy Rotation Slot')
  expect(generatedSlotName(4,4,'2.5','yellow',4,'multiplier')).toBe('Lackluster Blooming Multiplier Slot')
  expect(generatedSlotName(20,20,'10','white',4,'pies')).toBe('Perfect Sussy Everlasting Pie Slot')
 })
 it('rounds only for the base adjective, using normalized significant digits without converting huge amounts',()=>{
  for(const [base,word] of [['0.1','Sussy'],['0.2','Slimy'],['0.3','Stinky'],['0.4','Scary'],['0.5','Silly'],['1.235','Stinky'],['1.245',''],['9.995','Sussy'],['1e+1000','Sussy'],['1e-1000','Sussy']])expect(generatedSlotName(1,1,base,'brown',0,'pies')).toBe(['Useless',word,'Wood','Pie','Slot'].filter(Boolean).join(' '))
 })
 it('freezes color and word choice before saving and grants the same name once after all four holds',()=>{
  const state=acceptSlotcha(unlocked(),1000,samples([0,.99,.8,.35,.9,.999]))
  const wire=encodeSave(state)
  expect(wire.slotcha.pending).toMatchObject({v:8,h:1000,f:['brown',4]})
  expect(settleAndClaim(state,15999)).toBe(state)
  const done=settleAndClaim(decodeSave(wire),16000)
  expect(done.slots.at(-1)).toMatchObject({quality:5,purity:3,baseValue:'4',color:'brown',name:'Lackluster Scary Boring Pie Slot'})
  expect(settleAndClaim(done,99999)).toBe(done)
  const bad=structuredClone(wire);bad.slotcha.pending!.f![1]=5;expect(()=>decodeSave(bad)).toThrow()
 })
 it('gives every wheel a full one-second landing hold, including the final one',()=>{
  const roll=acceptSlotcha(unlocked(),0,()=>0).slotcha.pending!
  expect(slotchaPhase(roll,2999)).toMatchObject({stage:0,completed:0,holding:false})
  expect(slotchaPhase(roll,3000)).toMatchObject({stage:0,completed:1,holding:true})
  expect(slotchaPhase(roll,3999)).toMatchObject({stage:0,completed:1,holding:true})
  expect(slotchaPhase(roll,4000)).toMatchObject({stage:1,completed:1,holding:false})
  expect(slotchaPhase(roll,15000)).toMatchObject({stage:3,completed:4,holding:true,finished:false})
  expect(slotchaPhase(roll,15999).finished).toBe(false);expect(slotchaPhase(roll,16000).finished).toBe(true)
 })
})
describe('tab notifications and shared inventory filters',()=>{
 it('clears both Inventory source groups while retaining Build and Slotcha, even during an accepted spin',()=>{
  const state=acceptSpin(freshState(),0,()=>.3)
  state.notifications={inventorySlots:['s1'],inventoryWheels:['main'],buildSlots:['s1'],buildWheels:['main'],slotcha:false}
  const before=structuredClone(state),cleared=transact(state,{type:'clear-notifications',context:'Inventory'})
  expect(screenUnread(cleared,'Inventory')).toBe(false);expect(screenUnread(cleared,'Build')).toBe(true)
  expect(cleared.pending).toEqual(state.pending);expect(state).toEqual(before)
  expect(decodeSave(encodeSave(cleared))).toEqual(cleared)
  const both=transact(cleared,{type:'clear-notifications',context:'Build'})
  expect(screenUnread(both,'Build')).toBe(false)
 })
 it('allows explicitly clearing hidden notifications instead of merely hiding their parent badge',()=>{
  const state=freshState();state.showNotifications=false;state.notifications.inventorySlots=['s1']
  const html=renderToStaticMarkup(<ClearNotifications state={state} context="Inventory" action={()=>{}} />)
  expect(html).not.toContain('disabled')
  expect(transact(state,{type:'clear-notifications',context:'Inventory'}).notifications.inventorySlots).toEqual([])
 })
 it('compares both ratings consistently and exposes only owned dropdown values',()=>{
  const state=freshState(),slot=createSlot('s6','rotation');slot.quality=4;slot.purity=2;state.slots.push(slot);state.inventory.push(slot.id);state.nextSlot=7
  expect(collectionMetadata(state.slots,slot=>slot.color).qualities).toEqual([1,4]);expect(collectionMetadata(state.slots,slot=>slot.color).purities).toEqual([1,2])
  expect(ratingMatches(4,2,'At Least')).toBe(true);expect(ratingMatches(4,2,'At Most')).toBe(false);expect(ratingMatches(4,2,'Exactly')).toBe(false)
  expect(ratingMatches(4,null,'Exactly')).toBe(true)
  expect(slotSubtype(slot)).toBe('rotations');expect(matchesWheelFilters(state,state.wheels[0],{...defaultFilters(),subtype:'pies'})).toBe(true)
  const html=renderToStaticMarkup(<SlotList state={state} selectedId={null} onSelect={()=>{}} />)
  expect(html).toContain('Filter Subtype');expect(html).toContain('Rating Condition')
  expect(html).toContain('<option value="4">4</option>');expect(html).not.toContain('<option value="3">3</option>')
  const wheels=renderToStaticMarkup(<WheelList state={state} selectedId={null} onSelect={()=>{}} />)
  expect(wheels).not.toContain('<option value="4">4</option>')
 })
})
async function record(factory:IDBFactory,key:string,value?:unknown){
 const db=await new Promise<IDBDatabase>(resolve=>{const r=factory.open('capacity-update',1);r.onsuccess=()=>resolve(r.result)})
 try{return await new Promise<unknown>((resolve,reject)=>{const tx=db.transaction('saves',value===undefined?'readonly':'readwrite'),store=tx.objectStore('saves'),r=value===undefined?store.get(key):store.put(value,key);tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error)})}finally{db.close()}
}
describe('paired capacity migration',()=>{
 it('archives and resets a discarded capacity-era pair once under the approved guide baseline',async()=>{
  const factory=new IDBFactory(),repository=new SaveRepository(factory,'capacity-update',undefined,()=>0);await repository.open()
  await record(factory,'current',v10.pending);await record(factory,'backup',v10.overCapacity)
  try{
   expect(await repository.load()).toEqual({kind:'ready',state:freshState(0)})
   expect(await record(factory,'pre-guide-reset-v13')).toEqual({current:v10.pending,backup:v10.overCapacity})
   const once=await record(factory,'current');expect(await repository.load()).toEqual({kind:'ready',state:decodeSave(once)})
   expect(await record(factory,'current')).toEqual(once)
  }finally{repository.close()}
 })
 it('rolls back both checkpoints and the archive when any capacity migration write fails',async()=>{
  const factory=new IDBFactory(),repository=new SaveRepository(factory,'capacity-update');await repository.open()
  await record(factory,'current',v10.pending);await record(factory,'backup',v10.overCapacity)
  const put=IDBObjectStore.prototype.put,fault=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value,key){if(key==='backup')throw Error('Capacity storage fixture');return put.call(this,value,key)})
  try{await expect(repository.load()).rejects.toThrow('Capacity storage fixture')}finally{fault.mockRestore();repository.close()}
  expect(await record(factory,'current')).toEqual(v10.pending);expect(await record(factory,'backup')).toEqual(v10.overCapacity);expect(await record(factory,'pre-guide-reset-v13')).toBeUndefined()
 })
})
