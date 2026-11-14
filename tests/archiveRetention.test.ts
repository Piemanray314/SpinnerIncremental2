import {expect,it,vi,afterEach} from 'vitest'
import {IDBFactory,IDBKeyRange} from 'fake-indexeddb'
import {freshState} from '../src/game/engine'
import {encodeSave} from '../src/persistence/codec'
import {pruneRedundantArchives} from '../src/persistence/archiveRetention'
afterEach(()=>vi.unstubAllGlobals())
it('prunes only complete duplicate readable archive groups and preserves distinct/unknown histories',async()=>{
 vi.stubGlobal('IDBKeyRange',IDBKeyRange)
 const factory=new IDBFactory(),db=await new Promise<IDBDatabase>((resolve,reject)=>{const request=factory.open('archive-groups',1);request.onupgradeneeded=()=>request.result.createObjectStore('saves');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)})
 try{
  const a=freshState(),b=freshState();b.pies=b.lifetimePies='200'
  const wire=encodeSave(a),pair={current:wire,backup:wire},history=(save:unknown)=>({recent:{version:1,capturedAt:0,save}})
  const prefix='pre-local-recovery:'
  await new Promise<void>((resolve,reject)=>{const tx=db.transaction('saves','readwrite'),s=tx.objectStore('saves')
   for(const id of ['a','b','c','d','e'])s.put(pair,prefix+id)
   s.put(history(wire),prefix+'a:checkpoints');s.put(history(encodeSave(b)),prefix+'b:checkpoints');s.put(history(wire),prefix+'c:checkpoints')
   for(const id of ['d','e'])s.put({recent:{version:999}},prefix+id+':checkpoints')
   s.put({...pair,annotation:[undefined]},prefix+'u');s.put({...pair,annotation:Array(1)},prefix+'v')
   tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error)
  })
  await new Promise<void>((resolve,reject)=>{const tx=db.transaction('saves','readwrite');pruneRedundantArchives(tx.objectStore('saves'));tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error)})
  const keys=await new Promise<IDBValidKey[]>(resolve=>{const tx=db.transaction('saves'),r=tx.objectStore('saves').getAllKeys();tx.oncomplete=()=>resolve(r.result)})
  for(const id of ['a','b','d','e','u','v'])expect(keys).toContain(prefix+id)
  expect(keys).not.toContain(prefix+'c');expect(keys).not.toContain(prefix+'c:checkpoints')
  for(const id of ['a','b','d','e'])expect(keys).toContain(prefix+id+':checkpoints')
 }finally{db.close()}
})
