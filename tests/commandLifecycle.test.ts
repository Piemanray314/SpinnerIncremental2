import {describe,it,expect} from 'vitest'
import {IDBFactory} from 'fake-indexeddb'
import {freshState,transact} from '../src/game/engine'
import {GameController} from '../src/runtime/controller'
import {SaveRepository} from '../src/persistence/repository'
import {FEED_ANIMATION_MS} from '../src/content/muffins'
import type {GameState} from '../src/game/types'
describe('durable command outcomes',()=>{
 it('does not write an identical preference or stale animation completion',async()=>{
  const repo=new SaveRepository(new IDBFactory(),'no-op'),game=new GameController(repo,{mono:()=>0,wall:()=>1000},()=>.3)
  await game.activate();const before=game.getSnapshot().state!
  await game.action({type:'reduced-motion',enabled:before.reducedMotion});await game.action({type:'finish-feed-animation',id:99})
  expect(game.getSnapshot().mode).toBe('active');expect(game.getSnapshot().state).toBe(before);repo.close()
 })
 it('serializes a distinct action issued during an asynchronous durable write',async()=>{
  let release!:()=>void,notify!:()=>void
  const saving=new Promise<void>(resolve=>{notify=resolve}),held=new Promise<void>(resolve=>{release=resolve})
  class Delayed extends SaveRepository{hold=false;override async save(next:GameState,expected:number|null){if(this.hold){this.hold=false;notify();await held}return super.save(next,expected)}}
  const repo=new Delayed(new IDBFactory(),'queue'),game=new GameController(repo,{mono:()=>0,wall:()=>1000},()=>.3)
  await game.activate();repo.hold=true
  const first=game.action({type:'reduced-motion',enabled:true});await saving
  const second=game.action({type:'number-format',mode:'scientific'});release();await Promise.all([first,second])
  expect(game.getSnapshot().state).toMatchObject({reducedMotion:true,numberFormat:'scientific',revision:2});expect(game.getSnapshot().mode).toBe('active');repo.close()
 })
 it('keeps unchanged settings valid at the revision ceiling but rejects a real change',()=>{
  const state={...freshState(),revision:Number.MAX_SAFE_INTEGER}
  expect(transact(state,{type:'reduced-motion',enabled:state.reducedMotion})).toBe(state)
  expect(()=>transact(state,{type:'reduced-motion',enabled:!state.reducedMotion})).toThrow(/revision/)
 })
 it('finishes a resumed future-start feed animation using loaded monotonic time',async()=>{
  let mono=0,wall=1000000;const repo=new SaveRepository(new IDBFactory(),'feed-clock'),state=freshState()
  state.prestige.feeds=1;state.prestige.animation={id:1,startedAt:wall+86400000};await repo.save(state,null)
  const game=new GameController(repo,{mono:()=>mono,wall:()=>wall},()=>.3);await game.activate()
  mono=FEED_ANIMATION_MS-1;wall-=50000;await game.tick();expect(game.getSnapshot().state!.prestige.animation).not.toBeNull()
  mono++;await game.tick();expect(game.getSnapshot().state!.prestige.animation).toBeNull();expect(game.getSnapshot().state!.prestige.feeds).toBe(1);repo.close()
 })
})

it('preserves a final preference intent after an intervening queued change',async()=>{
 let release!:()=>void,notify!:()=>void;const held=new Promise<void>(resolve=>{release=resolve}),saving=new Promise<void>(resolve=>{notify=resolve})
 class Delayed extends SaveRepository{hold=false;override async save(next:GameState,expected:number|null){if(this.hold){this.hold=false;notify();await held}return super.save(next,expected)}}
 const repo=new Delayed(new IDBFactory(),'queue-intent'),game=new GameController(repo,{mono:()=>0,wall:()=>1000},()=>.3);await game.activate();repo.hold=true
 const first=game.action({type:'reduced-motion',enabled:true});await saving;const second=game.action({type:'reduced-motion',enabled:false}),third=game.action({type:'reduced-motion',enabled:true});release();await Promise.all([first,second,third])
 expect(game.getSnapshot().state).toMatchObject({reducedMotion:true,revision:3});repo.close()
})
it('drains an accepted write on handoff and discards queued commands after losing control',async()=>{
 let release!:()=>void,notify!:()=>void;const held=new Promise<void>(resolve=>{release=resolve}),saving=new Promise<void>(resolve=>{notify=resolve})
 class Delayed extends SaveRepository{hold=false;override async save(next:GameState,expected:number|null){if(this.hold){this.hold=false;notify();await held}return super.save(next,expected)}}
 const repo=new Delayed(new IDBFactory(),'queue-handoff'),game=new GameController(repo,{mono:()=>0,wall:()=>1000},()=>.3);await game.activate();repo.hold=true
 const first=game.action({type:'reduced-motion',enabled:true});await saving;const queued=game.action({type:'number-format',mode:'scientific'}),handoff=game.release();release();await Promise.all([first,queued,handoff])
 expect(game.getSnapshot().mode).toBe('standby');expect(game.getSnapshot().state).toMatchObject({reducedMotion:true,numberFormat:'standard',revision:1});repo.close()
})
