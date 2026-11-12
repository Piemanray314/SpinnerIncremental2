import {sourceRecords} from './fixtures/sourceRecords'
import {describe,it,expect,vi} from 'vitest'
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb'
import {freshState,settleSpin} from '../src/game/engine'
import {createSlot} from '../src/game/entities'
import {acceptFormat11} from './fixtures/format11'
import {encodeSave} from '../src/persistence/codec'
import {SaveRepository} from '../src/persistence/repository'
async function storage(){const factory=new IDBFactory(),repo=new SaveRepository(factory,'resource-transition');await repo.open();const db=await new Promise<IDBDatabase>(resolve=>{const q=factory.open('resource-transition',1);q.onsuccess=()=>resolve(q.result)});const write=(key:string,value:unknown)=>new Promise<void>((resolve,reject)=>{const t=db.transaction('saves','readwrite');t.objectStore('saves').put(value,key);t.oncomplete=()=>resolve();t.onabort=()=>reject(t.error)});const read=(key:string)=>new Promise<unknown>(resolve=>{const q=db.transaction('saves').objectStore('saves').get(key);q.onsuccess=()=>resolve(q.result)});return{repo,db,write,read}}
describe('schema17 pending non-pie transition',()=>{
 it('rolls back failed writes, preserves old rewards once, and recovers an entire compatible backup',async()=>{
  const s=freshState();s.rotations=s.lifetimeRotations='1000';s.wheels[0].level=2;s.wheels[0].priceRevision='wheel-5';s.wheels[0].lastUpgradeCost='400';s.rotations='300';const slot=createSlot('s6','rotation');slot.baseValue='2';s.slots.push(slot);s.nextSlot=7;s.inventory.push('s1');s.wheels[0].slots[0]=slot.id
  let draw=0;const accepted=acceptFormat11(s,1000,()=>draw++%2?.99:0),raw={...sourceRecords(encodeSave(accepted)),version:17};delete(raw as {guiScale?:number}).guiScale
  expect(accepted.pending!.rotations.value).toBe('7.625')
  const x=await storage();try{
   await x.write('current',raw);await x.write('backup',raw)
   const put=IDBObjectStore.prototype.put,fault=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,v,k){if(k==='backup')throw Error('migration fixture');return put.call(this,v,k)})
   try{await expect(x.repo.load()).rejects.toThrow('migration fixture')}finally{fault.mockRestore()}
   expect(await x.read('current')).toEqual(raw);expect(await x.read('pre-resource-scaling-v18')).toBeUndefined()
   const loaded=await x.repo.load();if(loaded.kind!=='ready'||!loaded.state)throw Error('Missing transition')
   expect(loaded.state).toMatchObject({version:freshState().version,guiScale:85,revision:accepted.revision+10,pending:{calculationVersion:11}});expect(loaded.state.pending).toEqual(accepted.pending)
   expect(await x.read('pre-resource-scaling-v18')).toEqual({current:raw,backup:raw});expect(await x.repo.load()).toEqual(loaded)
   const backup=await x.read('backup');await x.write('backup',{...raw,version:freshState().version+1});expect((await x.repo.load()).kind).toBe('blocked');await x.write('backup',backup)
   const broken=encodeSave(loaded.state);broken.slots[0].q=99;await x.write('current',broken);expect((await x.repo.load()).kind).toBe('recovery');await x.repo.recover()
   const recovered=await x.repo.load();if(recovered.kind!=='ready'||!recovered.state)throw Error('Missing recovery')
   expect(recovered.state.pending).toEqual(accepted.pending);const done=settleSpin(recovered.state,3000);expect(done.rotations).toBe('307.625');expect(done.lifetimeRotations).toBe('1007.625');await x.repo.save(done,recovered.state.revision)
   const reloaded=await x.repo.load();if(reloaded.kind!=='ready'||!reloaded.state)throw Error('Missing settlement');expect(settleSpin(reloaded.state,99999)).toBe(reloaded.state);expect(reloaded.state.rotations).toBe('307.625')
  }finally{x.db.close();x.repo.close()}
 })
})
