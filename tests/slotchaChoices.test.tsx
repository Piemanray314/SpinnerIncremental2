import {sourceRecords} from './fixtures/sourceRecords'
import {describe,it,expect,vi} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb'
import {freshState,transact,acceptSpin} from '../src/game/engine'
import {acceptSlotcha,settleSlotcha,generateSlotcha} from '../src/game/slotcha'
import {claimSlotcha,rerollSlotcha} from '../src/game/slotchaChoice'
import {slotchaRerollPrice} from '../src/game/slotchaPricing'
import {UPGRADE} from '../src/content/upgradeIds'
import {createSlot} from '../src/game/entities'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {SaveRepository} from '../src/persistence/repository'
import {GameController} from '../src/runtime/controller'
import {Slotcha} from '../src/ui/Slotcha'
import type {View} from '../src/runtime/controller'
const funded=()=>{const s=freshState();s.guide.step=10;s.pies=s.lifetimePies='10000';s.rotations=s.lifetimeRotations='100000';s.scraps=s.lifetimeScraps='100';return s}
const unlocked=()=>transact(funded(),{type:'buy-global',upgradeId:UPGRADE.spinningForSlots,mode:1},()=>.3)
const ready=()=>settleSlotcha(acceptSlotcha(unlocked(),1000,()=>.3),16000)
// Each v15 source below explicitly describes its accepted sequence.
async function storage(){const factory=new IDBFactory(),repo=new SaveRepository(factory,'choices');await repo.open();const db=await new Promise<IDBDatabase>(resolve=>{const r=factory.open('choices',1);r.onsuccess=()=>resolve(r.result)});return {repo,db,write:(key:string,value:unknown)=>new Promise<void>((resolve,reject)=>{const tx=db.transaction('saves','readwrite');tx.objectStore('saves').put(value,key);tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error)}),read:(key:string)=>new Promise<unknown>(resolve=>{const r=db.transaction('saves').objectStore('saves').get(key);r.onsuccess=()=>resolve(r.result)})}}
function source15(){const current=sourceRecords(encodeSave(unlocked()));current.wheels.forEach(w=>w.p=5);const {offer:_,giftGranted:__,...slotcha}=current.slotcha;void _;void __;return {...current,version:15,slotcha}}
describe('Slotcha gifts and claim boundary',()=>{
 it('grants one of each exact base, T1/Q1/P1, unique IDs and weighted colors in the paid unlock transaction',()=>{
  const random=vi.fn(()=>.999999),s=transact(funded(),{type:'buy-global',upgradeId:UPGRADE.spinningForSlots,mode:1},random)
  expect(random).toHaveBeenCalledTimes(24);expect(s.slots.slice(-4).map(x=>[x.definitionId,x.baseValue,x.tier,x.quality,x.purity,x.level,x.color])).toEqual([['pie1','2.5',1,1,1,1,'black'],['rotation','1.5',1,1,1,1,'black'],['add2','3',1,1,1,1,'black'],['times2','1.8',1,1,1,1,'black']])
  expect(s.inventory).toEqual(['s5','s6','s7','s8','s9']);expect(s.pies).toBe('0');expect(s.slotcha.giftGranted).toBe(true);expect(s.slotcha.accepted).toBe(0);expect(s.notifications.inventorySlots).toEqual(['s6','s7','s8','s9']);expect(decodeSave(encodeSave(s))).toEqual(s)
  expect(()=>transact(s,{type:'claim-slotcha-gift'},()=>0)).toThrow('not available')
 })
 it('rejects unlock without room atomically, preserving payment and random state',()=>{
  const s=funded();for(let i=6;i<=253;i++){s.slots.push(createSlot('s'+i,'pie1'));s.inventory.push('s'+i)}s.nextSlot=254
  const before=structuredClone(s),random=vi.fn(()=>0)
  expect(()=>transact(s,{type:'buy-global',upgradeId:UPGRADE.spinningForSlots,mode:1},random)).toThrow('four');expect(s).toEqual(before);expect(random).not.toHaveBeenCalled()
 })
 it('saves a completed unclaimed result without owning it, then claims exactly once',()=>{
  const s=ready();expect(s.slots).toHaveLength(9);expect(s.slotcha).toMatchObject({accepted:1,settled:0,pending:null,offer:{version:8,attempt:0,paidScraps:'0'},lastSlotId:null,readyAt:0})
  const decoded=decodeSave(encodeSave(s));expect(decoded).toEqual(s);expect(()=>acceptSlotcha(s,20000,()=>0)).toThrow('Claim or reroll')
  const done=claimSlotcha(decoded,20000);expect(done.slots).toHaveLength(10);expect(done.slotcha).toMatchObject({settled:1,offer:null,lastSlotId:'s10',readyAt:0});expect(()=>claimSlotcha(done,20001)).toThrow();expect(done.lifetimeScraps).toBe('100')
 })
 it('charges 1,2,4,8,16 Scraps once, replaces the offer and never advances the normal purchase count',()=>{
  let s=ready();const original=s.slotcha.offer
  for(const [i,paid] of ['1','2','4','8','16'].entries()){
   const before=Number(s.scraps);const accepted=rerollSlotcha(decodeSave(encodeSave(s)),20000+i*20000,()=>.99)
   expect(Number(accepted.scraps)).toBe(before-Number(paid));expect(accepted.slotcha).toMatchObject({accepted:1,settled:0,offer:null,pending:{attempt:i+1,paidScraps:paid}});expect(accepted.slots).toHaveLength(9)
   expect(()=>rerollSlotcha(accepted,20000,()=>0)).toThrow();s=settleSlotcha(decodeSave(encodeSave(accepted)),16000)
  }
  expect(s.slotcha.offer?.type.index).not.toBe(original?.type.index);expect(s.scraps).toBe('69');expect(s.lifetimeScraps).toBe('100')
  s=claimSlotcha(s,200000);const next=acceptSlotcha(s,s.slotcha.readyAt,()=>0);expect(next.slotcha.pending).toMatchObject({id:2,attempt:0,paidScraps:'0',paidRotations:'1000'});expect(slotchaRerollPrice(0)).toEqual({scraps:'1'})
 })
 it('rejects unaffordable rerolls before randomness and leaves the claim available',()=>{
  const s=ready();s.scraps='0';const random=vi.fn(()=>0),before=structuredClone(s)
  expect(()=>rerollSlotcha(s,20000,random)).toThrow('cannot afford');expect(s).toEqual(before);expect(random).not.toHaveBeenCalled();expect(claimSlotcha(s,20000).slots).toHaveLength(10)
 })
 it('starts a frozen future cooldown on Claim, not on the animation completion',()=>{
  let s=acceptSlotcha(unlocked(),1000,()=>0);s.slotcha.pending!.cooldownMs=60000;s=settleSlotcha(s,16000);expect(s.slotcha.readyAt).toBe(0)
  expect(claimSlotcha(s,100000).slotcha.readyAt).toBe(160000)
 })
 it('reserves unclaimed room against concurrent support grants and preserves accepted Play inputs',()=>{
  const s=ready();s.pies=s.lifetimePies='100';const pending=acceptSpin(s,20000,()=>.3).pending;s.pending=pending;s.accepted=1
  for(let i=10;i<=255;i++){s.slots.push(createSlot('s'+i,'pie1'));s.inventory.push('s'+i)}s.nextSlot=256
  expect(()=>transact(s,{type:'buy-global',upgradeId:UPGRADE.anotherOne,mode:1})).toThrow('limit');const done=claimSlotcha(s,20000);expect(done.slots).toHaveLength(256);expect(done.pending).toEqual(pending)
 })
 it('validates offer geometry, receipt, exclusive state and newer versions',()=>{
  const wire=encodeSave(ready());for(const mutate of [(w:typeof wire)=>{w.slotcha.pending=w.slotcha.offer},(w:typeof wire)=>{w.slotcha.offer!.j=2},(w:typeof wire)=>{w.slotcha.offer!.k=['1',0]},(w:typeof wire)=>{w.slotcha.offer!.base.i=99},(w:typeof wire)=>{w.slotcha.accepted=0}]){const bad=structuredClone(wire);mutate(bad);expect(()=>decodeSave(bad)).toThrow()}
  const future=structuredClone(wire);Object.assign(future.slotcha.offer!,{v:9});expect(()=>decodeSave(future)).toThrow('newer');Object.assign(future,{upgrades:{future:1}});expect(()=>decodeSave(future)).toThrow('newer')
 })
 it('shows plain Claim plus paired destinations and disposal/reroll choices',()=>{
  const state=ready(),view={state,mode:'active',busy:false,message:'',saved:true,canRecover:false,showResult:false,feedback:null,diagnostics:[]} as View
  const html=renderToStaticMarkup(<Slotcha view={view} elapsed={()=>0} reduced rollSlot={()=>{}} chooseSlot={()=>{}} />)
  const rows=[...html.matchAll(/<div class="slotcha-choice">(.*?)<\/div>/g)].map(match=>match[1])
  expect(rows).toHaveLength(3);expect(rows[0]).toContain('>Claim</button>');for(const row of rows.slice(1))expect(row.match(/<button/g)).toHaveLength(2)
  expect(rows[1]).toContain('Claim and Upgrade');expect(rows[1]).toContain('Claim and Equip')
  expect(rows[2]).toContain('Reroll? 1 scrap');expect(rows[2]).toContain('Claim and scrap')
  expect(html).not.toContain('Purchase Slot:');expect(html).toContain('Unclaimed:')
 })
})
describe('preserving schema 15 and durable choices',()=>{
 it('archives both originals, preserves progress, and never re-migrates',async()=>{
  const x=await storage(),wire=source15();try{await x.write('current',wire);await x.write('backup',wire);const result=await x.repo.load();expect(result).toMatchObject({kind:'ready',state:{version:freshState().version,revision:wire.revision+17,slotcha:{offer:null,giftGranted:false}}});expect(await x.read('pre-slotcha-choices-v16')).toEqual({current:wire,backup:wire});expect(await x.repo.load()).toEqual(result)}finally{x.repo.close();x.db.close()}
 })
 it('rolls migration writes back and protects a newer backup',async()=>{
  const x=await storage(),wire=source15();try{await x.write('current',wire);await x.write('backup',wire);const put=IDBObjectStore.prototype.put,spy=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value,key){if(key==='backup')throw Error('Disk fixture');return put.call(this,value,key)});try{await expect(x.repo.load()).rejects.toThrow('Disk fixture')}finally{spy.mockRestore()};expect(await x.read('current')).toEqual(wire);expect(await x.read('pre-slotcha-choices-v16')).toBeUndefined();await x.write('backup',{...wire,version:freshState().version+1});expect(await x.repo.load()).toMatchObject({kind:'blocked'});expect(await x.read('current')).toEqual(wire)}finally{x.repo.close();x.db.close()}
 })
 it('keeps previously accepted v3 auto-grants while new v4 results await Claim',()=>{
  const s=unlocked();s.slotcha.pending=generateSlotcha(1,1000,()=>.3);s.slotcha.accepted=1;s.slotcha.freeUsed=1
  const current=sourceRecords(encodeSave(s));current.wheels.forEach(w=>w.p=5);const {offer:_,giftGranted:__,...oldSlotcha}=current.slotcha;void _;void __;const old={...current,version:15,slotcha:oldSlotcha}
  const done=settleSlotcha(decodeSave(old),16000);expect(done.slots).toHaveLength(10);expect(done.slotcha.offer).toBeNull();expect(done.slotcha.settled).toBe(1)
 })
 it('grants the existing-owner gift once with injected randomness on activation',async()=>{
  const x=await storage(),wire=source15();wire.slots=wire.slots.slice(0,5);wire.inventory=['s5'];wire.nextSlot=6;wire.notifications.inventorySlots=[];wire.notifications.buildSlots=[]
  try{await x.write('current',wire);await x.write('backup',wire);const random=vi.fn(()=>.3),game=new GameController(x.repo,{mono:()=>0,wall:()=>1000},random);await game.activate();expect(game.getSnapshot().state?.slots).toHaveLength(9);expect(random).toHaveBeenCalledTimes(24);const again=new GameController(x.repo,{mono:()=>0,wall:()=>1000},()=>{throw Error('Must not regrant')});await again.activate();expect(again.getSnapshot().state?.slots).toHaveLength(9)}finally{x.repo.close();x.db.close()}
 })
 it('defers a full-inventory existing-owner gift until room is made, without blocking play',async()=>{
  const x=await storage(),wire=source15();const state=decodeSave(wire);for(let i=state.nextSlot;i<=256;i++){state.slots.push(createSlot('s'+i,'pie1'));state.inventory.push('s'+i)}state.nextSlot=257
  try{await x.repo.save(state,null);const random=vi.fn(()=>.3),game=new GameController(x.repo,{mono:()=>0,wall:()=>1000},random);await game.activate();expect(game.getSnapshot()).toMatchObject({mode:'active',state:{slotcha:{giftGranted:false}}});expect(random).not.toHaveBeenCalled();for(const id of ['s253','s254','s255','s256'])await game.action({type:'scrap',kind:'slot',id});await game.action({type:'claim-slotcha-gift'});expect(game.getSnapshot().state?.slots).toHaveLength(256);expect(game.getSnapshot().state?.slotcha.giftGranted).toBe(true);expect(random).toHaveBeenCalledTimes(24)}finally{x.repo.close();x.db.close()}
 })
 it('recovers one whole unclaimed backup and claims it without duplicating a later grant',async()=>{
  const x=await storage(),offer=ready();try{await x.write('current','broken');await x.write('backup',encodeSave(offer));expect(await x.repo.load()).toMatchObject({kind:'recovery',backup:{slotcha:{offer:{version:8}}}});await x.repo.recover();const loaded=await x.repo.load();if(loaded.kind!=='ready'||!loaded.state)throw Error('Expected recovered state');const claimed=claimSlotcha(loaded.state,20000);await x.repo.save(claimed,loaded.state.revision);const again=await x.repo.load();expect(again).toMatchObject({kind:'ready',state:{slotcha:{offer:null,settled:1}}});if(again.kind==='ready'&&again.state)expect(()=>claimSlotcha(again.state!,20000)).toThrow()}finally{x.repo.close();x.db.close()}
 })
 it('serializes repeated Claim/Reroll clicks, persists an offer and retries a failed claim without duplication',async()=>{
  class Failure extends SaveRepository{fail=false;override async save(...args:Parameters<SaveRepository['save']>){if(this.fail)throw Error('Disk fixture');return super.save(...args)}}
  const repo=new Failure(new IDBFactory(),'choice-runtime');await repo.save(ready(),null);let mono=0;const game=new GameController(repo,{mono:()=>mono,wall:()=>1000+mono},()=>.99)
  try{await game.activate();await Promise.all([game.chooseSlot('reroll'),game.chooseSlot('reroll')]);expect(game.getSnapshot().state?.scraps).toBe('99');mono=16000;await game.tick();repo.fail=true;await game.chooseSlot('claim');expect(game.getSnapshot()).toMatchObject({mode:'error',feedback:{kind:'storage'}});repo.fail=false;const retry=new GameController(repo,{mono:()=>mono,wall:()=>17000},()=>{throw Error('Do not reroll')});await retry.activate();expect(retry.getSnapshot().state?.slotcha.offer).not.toBeNull();await Promise.all([retry.chooseSlot('claim'),retry.chooseSlot('claim')]);expect(retry.getSnapshot().state?.slots).toHaveLength(10);expect((await repo.load()).kind).toBe('ready')}finally{repo.close()}
 })
})
