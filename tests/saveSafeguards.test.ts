import {sourceRecords} from './fixtures/sourceRecords'
import {V14_UPGRADE_IDS} from '../src/content/upgradeIds'
import v13 from './fixtures/v13.json'
import v14 from './fixtures/v14.json'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { freshState, acceptSpin, settleSpin, transact } from '../src/game/engine'
import { fullBuild, payingRandom } from './fixtures/build'
import * as codec from '../src/persistence/codec'
import { frameRepairPlan, repairLegacySupportFrame } from '../src/persistence/frameRepair'
import { SaveRepository } from '../src/persistence/repository'
import { CHECKPOINT_INTERVAL_MS, CHECKPOINT_RECENT, CHECKPOINT_OLDER } from '../src/persistence/checkpoints'
import { UPGRADE } from '../src/content/upgradeIds'
import { GameController } from '../src/runtime/controller'

async function setup() {
  const f = new IDBFactory(), clock = { now: 1000 }, repository = new SaveRepository(f, 'safety-test', undefined, () => clock.now)
  await repository.open()
  const db = await new Promise<IDBDatabase>(resolve => { const r = f.open('safety-test', 1); r.onsuccess = () => resolve(r.result) })
  const put = async (key: string, value: unknown) => new Promise<void>((resolve, reject) => { const tx = db.transaction('saves', 'readwrite'); tx.objectStore('saves').put(value, key); tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error) })
  const read = async (key: string) => new Promise<unknown>(resolve => { const r = db.transaction('saves').objectStore('saves').get(key); r.onsuccess = () => resolve(r.result) })
  const keys = async () => new Promise<IDBValidKey[]>(resolve => { const r = db.transaction('saves').objectStore('saves').getAllKeys(); r.onsuccess = () => resolve(r.result) })
  return { f, clock, repository, put, read, keys, close: () => { db.close(); repository.close() } }
}
function brokenLegacyFrame() {
  const wire = structuredClone(v14.fresh)
  const wheel = wire.wheels.find(w => w.d === 'multiply-frame')!
  wheel.s = [wheel.s[0]]; wheel.p = 3
  return wire
}
afterEach(() => vi.restoreAllMocks())
describe('known legacy frame recovery', () => {
  it('rejects the mixed frame normally and offers a complete preserving repair only', () => {
    const raw = brokenLegacyFrame(), before = structuredClone(raw)
    expect(() => codec.decodeSave(raw)).toThrow('Invalid wheel frame')
    const repaired = repairLegacySupportFrame(raw)!
    expect(repaired.wheels.map(w => w.slots.length)).toEqual([4, 5, 6])
    const expected = structuredClone(before); expected.wheels[2].s.push(null,null,null,null,null)
    const transitioned=codec.decodeSave(expected);transitioned.revision++
    expect(codec.encodeSave(repaired)).toEqual(codec.encodeSave(transitioned))
    expect(raw).toEqual(before)
    expect(repairLegacySupportFrame(codec.encodeSave(repaired))).toBeNull()
  })
  it('does not repair arbitrary truncation, main frames, wheel-4 rows, bad ownership or bad payments', () => {
    const short = brokenLegacyFrame(); short.wheels[2].s.push(null)
    const modern = brokenLegacyFrame(); modern.wheels[2].p = 4
    const main = codec.encodeSave(fullBuild()); main.wheels[0].s.pop()
    expect(repairLegacySupportFrame(short)).toBeNull(); expect(repairLegacySupportFrame(modern)).toBeNull(); expect(repairLegacySupportFrame(main)).toBeNull()
    const duplicate = brokenLegacyFrame(); duplicate.inventory.push('s7')
    const invalidPaid = brokenLegacyFrame(); invalidPaid.wheels[0].c = ['9',8]
    expect(() => repairLegacySupportFrame(duplicate)).toThrow('exactly one')
    expect(() => repairLegacySupportFrame(invalidPaid)).toThrow('cost or lifetime')
    expect(() => frameRepairPlan(brokenLegacyFrame(), {version:999})).toThrow('newer')
  })
  it('repairs both records and archives untouched originals without a second repair on reload', async () => {
    const x = await setup(), raw = brokenLegacyFrame()
    try {
      await x.put('current', raw); await x.put('backup', raw)
      expect(await x.repository.load()).toMatchObject({ kind:'recovery', canRepair:true, backup:null })
      await x.repository.repairFrames()
      const loaded = await x.repository.load()
      expect(loaded).toMatchObject({kind:'ready',state:{revision:21}})
      const key = (await x.keys()).find(k=>String(k).startsWith('pre-support-frame-repair:'))!
      expect(await x.read(String(key))).toEqual({current:raw,backup:raw})
      await expect(x.repository.repairFrames()).rejects.toThrow('no longer needs')
      expect(await x.repository.load()).toEqual(loaded)
    } finally { x.close() }
  })
  it('rolls back repair archives and both replacements on storage failure', async () => {
    const x = await setup(), raw = brokenLegacyFrame(), original = IDBObjectStore.prototype.put
    try {
      await x.put('current', raw); await x.put('backup', raw)
      vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,...args:Parameters<IDBObjectStore['put']>){if(args[1]==='backup')throw Error('storage failed');return original.apply(this,args)})
      await expect(x.repository.repairFrames()).rejects.toThrow('storage failed')
      expect(await x.read('current')).toEqual(raw);expect(await x.read('backup')).toEqual(raw)
      expect((await x.keys()).filter(k=>String(k).startsWith('pre-support-frame-repair:'))).toEqual([])
    } finally { x.close() }
  })
  it('retains an accepted outcome and settles it once after a layout repair', async () => {
    const x = await setup(), pending = codec.decodeSave(v13.pending), raw = {...sourceRecords(codec.encodeSave(pending),V14_UPGRADE_IDS),version:14}
    delete (raw.upgrades as Partial<typeof raw.upgrades>)[UPGRADE.comboRotations];delete (raw.upgradeSpending as Partial<typeof raw.upgradeSpending>)[UPGRADE.comboRotations]
    raw.wheels[2].s = [raw.wheels[2].s[0]];raw.wheels[2].p=3
    try {
      await x.put('current',raw);await x.put('backup',raw)
      await x.repository.repairFrames()
      const loaded = await x.repository.load()
      if(loaded.kind!=='ready'||!loaded.state)throw Error('No repaired state')
      expect(loaded.state.pending).toEqual(pending.pending)
      const done = settleSpin(loaded.state,3000)
      await x.repository.save(done,loaded.state.revision)
      expect(settleSpin(done,90000)).toEqual(done)
      expect(done.last!.pies.value).toBe(pending.pending!.pies.value)
    }finally{x.close()}
  })
  it('round-trips both support grants with the complete current frame sizes', () => {
    let state=freshState();state.guide.step=6;state.pies=state.lifetimePies='250'
    state=transact(state,{type:'buy-global',upgradeId:UPGRADE.anotherOne,mode:1})
    state=transact(state,{type:'buy-global',upgradeId:UPGRADE.multipliers,mode:1})
    expect(codec.decodeSave(codec.encodeSave(state))).toEqual(state)
    expect(state.wheels.map(w=>w.slots.length)).toEqual([4,5,6])
    expect(state.wheels.slice(1).map(w=>w.slots.filter(Boolean).length)).toEqual([0,0]);expect(state.inventory).toEqual(['s5','s6','s7'])
  })
  it('records the diagnostic and lets the controlling runtime explicitly repair', async () => {
    const x=await setup(), raw=brokenLegacyFrame()
    try{
      await x.put('current',raw);await x.put('backup',raw)
      const game=new GameController(x.repository,{mono:()=>0,wall:()=>1000},()=>.3)
      await game.activate();expect(game.getSnapshot()).toMatchObject({mode:'recovery',canRepair:true,diagnostics:[{checkId:'FRAME_SCHEMA'}]})
      await game.repairFrames();expect(game.getSnapshot()).toMatchObject({mode:'active',canRepair:false})
      await game.release()
    }finally{x.close()}
  })
})
describe('spaced local safety checkpoints', () => {
  it('retains two older validated points instead of consecutive autosaves', async () => {
    const x=await setup(), initial=freshState()
    try{
      await x.repository.save(initial,null)
      const one=transact(initial,{type:'reduced-motion',enabled:true});await x.repository.save(one,0)
      expect(await x.read(CHECKPOINT_RECENT)).toMatchObject({capturedAt:1000,save:{revision:0}})
      x.clock.now+=CHECKPOINT_INTERVAL_MS
      const two=transact(one,{type:'reduced-motion',enabled:false});await x.repository.save(two,1)
      expect(await x.read(CHECKPOINT_RECENT)).toMatchObject({save:{revision:1}})
      expect(await x.read(CHECKPOINT_OLDER)).toMatchObject({save:{revision:0}})
      await x.put('current','bad current');await x.put('backup','bad backup')
      expect(await x.repository.load()).toMatchObject({kind:'recovery',backup:{revision:1}})
      await x.repository.recover()
      expect(await x.repository.load()).toEqual({kind:'ready',state:one})
      const key=(await x.keys()).find(k=>String(k).startsWith('pre-local-recovery:')&&!String(k).endsWith(':checkpoints'))!
      expect(await x.read(String(key))).toEqual({current:'bad current',backup:'bad backup'})
    }finally{x.close()}
  })
  it('falls back again if the recent safety snapshot is unreadable', async () => {
    const x=await setup(), initial=freshState()
    try{
      await x.repository.save(initial,null)
      const one=transact(initial,{type:'reduced-motion',enabled:true});await x.repository.save(one,0)
      x.clock.now+=CHECKPOINT_INTERVAL_MS
      await x.repository.save(transact(one,{type:'reduced-motion',enabled:false}),1)
      await x.put('current','bad');await x.put('backup','bad');await x.put(CHECKPOINT_RECENT,{version:1,capturedAt:1000,save:{version:999}})
      expect(await x.repository.load()).toMatchObject({kind:'recovery',backup:{revision:0}})
      await x.repository.recover();expect(await x.repository.load()).toEqual({kind:'ready',state:initial})
    }finally{x.close()}
  })
  it.each([1,2])('protects newer checkpoint data (envelope %s) and newer primary data', async version => {
    const x=await setup(), initial=freshState(), newer={version,capturedAt:1000,save:version===1?{version:999}:codec.encodeSave(initial)}
    try{
      await x.repository.save(initial,null);await x.put(CHECKPOINT_RECENT,newer)
      x.clock.now+=CHECKPOINT_INTERVAL_MS
      await x.repository.save(transact(initial,{type:'reduced-motion',enabled:true}),0)
      expect(await x.read(CHECKPOINT_RECENT)).toEqual(newer)
      await x.put('current',{version:999})
      expect(await x.repository.load()).toMatchObject({kind:'blocked'})
      await expect(x.repository.recover()).rejects.toThrow('newer')
    }finally{x.close()}
  })
  it('refuses an unreadable serializer output before touching any checkpoints', async () => {
    const x=await setup(), initial=fullBuild()
    try{
      await x.repository.save(initial,null);const before=await x.read('current'),older=await x.read(CHECKPOINT_RECENT)
      const broken=codec.encodeSave(transact(initial,{type:'reduced-motion',enabled:true}));broken.wheels[2].s.pop()
      vi.spyOn(codec,'encodeSave').mockReturnValue(broken)
      await expect(x.repository.save(transact(initial,{type:'reduced-motion',enabled:true}),0)).rejects.toThrow('Invalid wheel frame')
      expect(await x.read('current')).toEqual(before);expect(await x.read(CHECKPOINT_RECENT)).toEqual(older)
    }finally{x.close()}
  })
  it('restores a saved accepted spin without rerolling or duplicating settlement', async () => {
    const x=await setup(), initial=fullBuild(), pending=acceptSpin(initial,1000,payingRandom())
    try{
      await x.repository.save(initial,null);await x.repository.save(pending,0)
      x.clock.now+=CHECKPOINT_INTERVAL_MS
      const done=settleSpin(pending,3000);await x.repository.save(done,1)
      await x.put('current','broken');await x.put('backup','broken')
      await x.repository.recover();const loaded=await x.repository.load()
      if(loaded.kind!=='ready'||!loaded.state)throw Error('No recovery')
      expect(loaded.state.pending).toEqual(pending.pending)
      const restored=settleSpin(loaded.state,3000);await x.repository.save(restored,1)
      const final=await x.repository.load();if(final.kind!=='ready'||!final.state)throw Error('No final')
      expect(settleSpin(final.state,9000).pies).toBe(done.pies);expect(final.state.settled).toBe(1)
    }finally{x.close()}
  })
})
it('offers the valid backup even when an optional integrity diagnostic write fails',async()=>{
 const f=await setup();try{
  const good=codec.encodeSave(fullBuild()),broken=structuredClone(good);broken.wheels[0].c=['1',9]
  await f.put('current',broken);await f.put('backup',good)
  const original=IDBObjectStore.prototype.put
  vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value:unknown,key?:IDBValidKey){if(key==='integrity-diagnostic')throw Error('quota');return original.call(this,value,key)})
  const loaded=await f.repository.load();expect(loaded.kind).toBe('recovery');if(loaded.kind==='recovery')expect(loaded.backup).toEqual(codec.decodeSave(good))
 }finally{f.close()}
})
