import {describe,it,expect,vi} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb'
import {freshState,transact,acceptSpin,settleSpin} from '../src/game/engine'
import {createWheel,slotPlacement} from '../src/game/entities'
import {ownershipIndex} from '../src/game/ownership'
import {UPGRADE} from '../src/content/upgradeIds'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {SaveRepository} from '../src/persistence/repository'
import {readStore,writeStore} from './fixtures/indexedDatabase'
import {fullBuild} from './fixtures/build'
import {BuildEditor} from '../src/ui/BuildEditor'
import {Settings} from '../src/ui/Settings'
import {planBuildDrop} from '../src/ui/buildDrop'
import type {StoredState} from '../src/persistence/codec'
vi.mock('../src/ui/ResetProgress',()=>({ResetProgress:()=>null}))
vi.mock('../src/ui/AccountSettings',()=>({AccountSettings:()=>null}))

function build(){const s=freshState();s.upgrades[UPGRADE.anotherOne]=1;s.guide.step=12;return s}
function oldSave(pending=false){
 const s=build();s.confirmWheelReplacement=false;s.wheels.push(createWheel('spare','pie-frame'))
 const accepted=pending?acceptSpin(s,1000,()=>.3):s
 if(accepted.pending){accepted.pending.calculationVersion=18;for(const landing of accepted.pending.landings)delete landing.wheelBaseCriticalChance}
 const raw=encodeSave(accepted) as unknown as Record<string,unknown>
 const wire=raw as unknown as StoredState;wire.inventory=[];wire.wheels[1].s[0]='s5'
 raw.version=25;delete raw.wheelcha;delete raw.dragAndDrop
 return {raw,before:accepted}
}
describe('Build drag and drop',()=>{
 it('adds or replaces once using authoritative placement and returns the displaced slot',()=>{
  const s=build(),before=structuredClone(s)
  const replacement=planBuildDrop(s,{kind:'slot',id:'s5'},{wheelId:'main',position:0})
  expect(replacement.problem).toBeNull();const replaced=transact(s,replacement.action!)
  expect(replaced.wheels[0].slots[0]).toBe('s5');expect(replaced.inventory).toEqual(['s1']);expect(s).toEqual(before)
  const removed=transact(s,{type:'remove-slot',wheelId:'main',position:1})
  const empty=planBuildDrop(removed,{kind:'slot',id:'s5'},{wheelId:'main',position:1})
  expect(transact(removed,empty.action!).wheels[0].slots[1]).toBe('s5')
  expect(planBuildDrop(removed,{kind:'slot',id:'s5'},{wheelId:'main',position:null}).action).toEqual(empty.action)
 })
 it('rejects capacity using the replaced slot budget, without spending or moving ownership',()=>{
  const s=build();s.slots[4].baseValue='1000';s.slots[4].quality=4
  const before=structuredClone(s),plan=planBuildDrop(s,{kind:'slot',id:'s5'},{wheelId:'main',position:0})
  expect(plan).toEqual({action:null,problem:'Not enough capacity.'});expect(s).toEqual(before)
  s.slots[4].baseValue='1';s.slots[4].quality=1
  expect(planBuildDrop(s,{kind:'slot',id:'s5'},{wheelId:'main',position:0}).problem).toBeNull()
 })
 it('checks current ownership, compatibility, pending spins and disabled state on release',()=>{
  const s=build(),item={kind:'slot' as const,id:'s5'},target={wheelId:'main',position:0}
  expect(planBuildDrop(s,item,target,true).action).toBeNull()
  expect(planBuildDrop(s,{kind:'slot',id:'gone'},target).action).toBeNull()
  const pending=acceptSpin(s,0,()=>.3)
  expect(planBuildDrop(pending,item,target).problem).toContain('Finish the spin')
  s.slots[4].definitionId='add2'
  expect(planBuildDrop(s,item,target).problem).toContain('does not fit')
 })
 it('swaps to an empty wheel and returns every outgoing slot unchanged',()=>{
  const s=build();s.confirmWheelReplacement=false;s.wheels.push(createWheel('spare','pie-frame'))
  const plan=planBuildDrop(s,{kind:'wheel',id:'spare'},{wheelId:'main',position:0}),next=transact(s,plan.action!)
  expect(next.loadout.mainWheelId).toBe('spare');expect(next.wheels.every(w=>w.slots.every(id=>id===null))).toBe(true)
  expect(next.inventory).toEqual(['s5','s1','s2','s3','s4']);expect(next.slots).toEqual(s.slots)
  expect(decodeSave(encodeSave(next))).toEqual(next)
  expect(planBuildDrop(next,{kind:'wheel',id:'spare'},{wheelId:'spare',position:null}).action).toBeNull()
 })
 it('empties removed support wheels and rejects mounting on unequipped wheels in both input modes',()=>{
  const s=fullBuild(),next=transact(s,{type:'remove-wheel',wheelId:'add'})
  expect(next.wheels.find(w=>w.id==='add')!.slots.every(id=>id===null)).toBe(true);expect(next.inventory).toContain('s6')
  expect(()=>transact(next,{type:'swap',wheelId:'add',position:0,inventorySlotId:'s6'})).toThrow('Equip this wheel')
  expect(slotPlacement(s,'s6')).toBe('Equipped in '+s.wheels.find(w=>w.id==='add')!.name);expect(ownershipIndex(s).placement('s6')).toBe(slotPlacement(s,'s6'))
  expect(ownershipIndex(next).placement('s6')).toBe('Not Equipped')
 })
 it('grants an empty unequipped wheel and its slot separately',()=>{
  const s=freshState();s.guide.step=12;s.pies=s.lifetimePies='100000';s.rotations=s.lifetimeRotations='1000'
  const next=transact(s,{type:'buy-global',upgradeId:UPGRADE.anotherOne,mode:1})
  expect(next.wheels.find(w=>w.id==='add')!.slots.every(id=>id===null)).toBe(true)
  expect(next.inventory).toContain('s6');expect(decodeSave(encodeSave(next))).toEqual(next)
 })
 it('defaults on, persists the checkbox off, and retains the original button controls',()=>{
  const s=build();expect(s.dragAndDrop).toBe(true)
  const enabled=renderToStaticMarkup(<BuildEditor state={s} disabled={false} action={()=>{}} openItem={()=>{}}/>)
  expect(enabled).toContain('build-drag-enabled');expect(enabled).toContain('data-build-wheel="main"');expect(enabled).toContain('data-build-position="0"')
  const off=transact(s,{type:'drag-and-drop',enabled:false}),restored=decodeSave(encodeSave(off))
  expect(restored.dragAndDrop).toBe(false);expect(transact(off,{type:'drag-and-drop',enabled:false})).toBe(off)
  const html=renderToStaticMarkup(<BuildEditor state={restored} disabled={false} action={()=>{}} openItem={()=>{}}/>)
  expect(html).not.toContain('build-drag-enabled');expect(html).not.toContain('data-build-wheel=');expect(html).toContain('>Replace</button>')
  expect(renderToStaticMarkup(<Settings state={off} disabled={false} action={()=>{}}/>)).toContain('Enable Drag and Drop in Build')
 })
})

describe('schema26 preserving empty-wheel transition',()=>{
 it('moves old inactive contents after validating them, preserving a pending outcome and every owned item',()=>{
  const {raw,before}=oldSave(true),original=structuredClone(raw),next=decodeSave(raw)
  expect(next.version).toBe(freshState().version);expect(next.dragAndDrop).toBe(true);expect(next.revision).toBe(before.revision+4)
  expect(next.inventory).toEqual(['s5']);expect(next.wheels[1].slots.every(id=>id===null)).toBe(true)
  expect(next.slots).toEqual(before.slots);expect(next.pending).toEqual(before.pending);expect(raw).toEqual(original)
  expect(decodeSave(encodeSave(next))).toEqual(next)
  expect(settleSpin(next,5000).pies).toBe(settleSpin(before,5000).pies)
 })
 it('rejects invalid old assignments before normalization and rejects new inactive contents or malformed preferences',()=>{
  const {raw}=oldSave(),duplicate=structuredClone(raw) as unknown as StoredState;duplicate.inventory=['s5']
  expect(()=>decodeSave(duplicate)).toThrow('exactly one')
  const newWire=structuredClone(raw);newWire.version=26;newWire.dragAndDrop=true
  expect(()=>decodeSave(newWire)).toThrow('Unequipped wheels')
  const fresh=encodeSave(build());delete (fresh as Partial<StoredState>).dragAndDrop
  expect(()=>decodeSave(fresh)).toThrow('setting')
  expect(()=>decodeSave({...fresh,version:freshState().version+1})).toThrow('newer')
 })
 it('archives current and backup atomically, preserves originals after a failed migration and migrates once',async()=>{
  const factory=new IDBFactory(),name='build-drag',repo=new SaveRepository(factory,name);await repo.open()
  const {raw}=oldSave(true);await writeStore(factory,name,'current',raw);await writeStore(factory,name,'backup',raw)
  const put=IDBObjectStore.prototype.put,spy=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value,key){if(key==='backup')throw Error('Disk fixture');return put.call(this,value,key)})
  try{await expect(repo.load()).rejects.toThrow('Disk fixture')}finally{spy.mockRestore()}
  let records=await readStore(factory,name);expect(records.current).toEqual(raw);expect(records['pre-build-drag-v26']).toBeUndefined()
  try{
   const loaded=await repo.load();expect(loaded).toMatchObject({kind:'ready',state:{version:freshState().version,dragAndDrop:true}})
   records=await readStore(factory,name);expect(records['pre-build-drag-v26']).toEqual({current:raw,backup:raw})
   expect(await repo.load()).toEqual(loaded)
  }finally{repo.close()}
 })
})
