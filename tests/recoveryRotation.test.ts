import {describe,it,expect} from 'vitest'
import {IDBFactory} from 'fake-indexeddb'
import {freshState,transact} from '../src/game/engine'
import {encodeSave} from '../src/persistence/codec'
import {validateSave} from '../src/persistence/schema'
import {SaveRepository} from '../src/persistence/repository'
import {CHECKPOINT_INTERVAL_MS} from '../src/persistence/checkpoints'
import {readStore,writeStore} from './fixtures/indexedDatabase'
describe('preserving ordinary rolling checkpoints',()=>{
 it('archives an unreadable current-schema backup before an ordinary preference write',async()=>{
  const factory=new IDBFactory(),repo=new SaveRepository(factory,'backup'),state=freshState()
  await repo.save(state,null)
  const unreadable={...encodeSave(state),pies:['bad',0],sentinel:'recoverable original'}
  await writeStore(factory,'backup','backup',unreadable)
  expect((await repo.load()).kind).toBe('ready')
  await repo.save(transact(state,{type:'reduced-motion',enabled:true}),0)
  const records=await readStore(factory,'backup')
  expect(Object.entries(records).filter(([key])=>key.startsWith('unreadable-rolling-backup:')).map(([,value])=>value)).toEqual([unreadable])
  expect(records.backup).toEqual(encodeSave(state));expect((await repo.load()).kind).toBe('ready');repo.close()
 })
 it.each(['checkpoint-recent','checkpoint-older'])('preserves unreadable %s exactly before replacing it',async key=>{
  let now=1000000;const factory=new IDBFactory(),repo=new SaveRepository(factory,'checkpoint',undefined,()=>now),state=freshState()
  await repo.save(state,null)
  const unreadable={version:1,capturedAt:now,save:{...encodeSave(state),pies:['bad',0]},sentinel:key}
  await writeStore(factory,'checkpoint',key,unreadable);now+=CHECKPOINT_INTERVAL_MS
  await repo.save(transact(state,{type:'reduced-motion',enabled:true}),0)
  expect(Object.values(await readStore(factory,'checkpoint'))).toContainEqual(unreadable);repo.close()
 })
 it('archives and rebases future-dated history after clock rollback without changing progress',async()=>{
  let now=1000000;const factory=new IDBFactory(),repo=new SaveRepository(factory,'rollback',undefined,()=>now),state=freshState()
  await repo.save(state,null);const before=await readStore(factory,'rollback');now-=100000
  await repo.save(transact(state,{type:'reduced-motion',enabled:true}),0)
  const after=await readStore(factory,'rollback')
  expect(after['checkpoint-recent']).toMatchObject({capturedAt:now,save:before.current})
  expect(after['checkpoint-older']).toEqual(after['checkpoint-recent'])
  expect(Object.values(after)).toContainEqual({recent:before['checkpoint-recent'],older:before['checkpoint-older']});repo.close()
 })
 it('rejects a sparse wheel array at both writer and runtime validation boundaries',()=>{
  const state=freshState();state.wheels[0].slots[0]=null;delete state.wheels[0].slots[0]
  expect(()=>encodeSave(state)).toThrow(/Sparse/);expect(()=>validateSave(state)).toThrow(/frame/)
 })
})

it('encodes detached nested prestige metadata and accepted flavor inputs',()=>{
 const state=freshState();state.prestige.feeds=1;state.prestige.animation={id:1,startedAt:1000}
 const wire=encodeSave(state)
 wire.prestige.automation.levels[0]=true;wire.prestige.animation!.startedAt=2000
 expect(state.prestige.automation.levels[0]).toBe(false);expect(state.prestige.animation.startedAt).toBe(1000)
})
