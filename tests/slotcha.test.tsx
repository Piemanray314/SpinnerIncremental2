import {slotCost} from './fixtures/itemPricing'
import {settleAndClaim} from './slotchaHelpers'
// Pre-guide local migration assertions were replaced by guideFoundation reset coverage.
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { IDBFactory } from 'fake-indexeddb'
import { UPGRADE } from '../src/content/upgradeIds'
import { SLOTCHA_TYPES, SLOTCHA_QUALITY, SLOTCHA_PURITY, SLOTCHA_BASES, ratingEntries } from '../src/content/slotcha'
import { rollWeighted, weightedSectors, rolledValue } from '../src/game/weightedWheel'
import { acceptSlotcha } from '../src/game/slotcha'
import { validateSlotcha } from '../src/game/slotchaValidation'
import { freshState, acceptSpin, settleSpin, transact } from '../src/game/engine'
import { createSlot, slotCapacity } from '../src/game/entities'
import { slotValue } from '../src/game/trace'
import { slotLevelQuote } from '../src/game/costs'
import { encodeSave, decodeArchivedSave as decodeSave } from '../src/persistence/codec'
import { SaveRepository } from '../src/persistence/repository'
import { GameController } from '../src/runtime/controller'
import { Slotcha } from '../src/ui/Slotcha'
import type { View } from '../src/runtime/controller'
import v9 from './fixtures/v9.json'
const unlocked=()=>{const s=freshState();s.upgrades[UPGRADE.spinningForSlots]=1;s.guide.step=10;s.slotcha.giftGranted=true;return s}
const samples=(values:number[])=>{let i=0;return ()=>values[i++ % values.length]}

describe('weighted acquisition, independent tables and exact geometry',()=>{
  it('has type frequencies 5/1/3/2 and independent quality/purity frequencies 16/8/4/2/1',()=>{
    const counts=new Map<string,number>()
    for(let i=0;i<11;i++){const kind=rolledValue(rollWeighted(SLOTCHA_TYPES,()=> (i+.5)/11));counts.set(kind,(counts.get(kind)??0)+1)}
    expect(Object.fromEntries(counts)).toEqual({pies:5,rotations:1,addition:3,multiplier:2})
    expect(SLOTCHA_QUALITY.map(e=>e.weight)).toEqual([16,8,4,2,1]);expect(SLOTCHA_PURITY).not.toBe(SLOTCHA_QUALITY)
    const q=Array<number>(5).fill(0)
    for(let i=0;i<31;i++)q[rolledValue(rollWeighted(SLOTCHA_QUALITY,()=> (i+.5)/31))-1]++
    expect(q).toEqual([16,8,4,2,1]);expect(ratingEntries(20).map(e=>e.weight).slice(-3)).toEqual([4,2,1])
  })
  it('supports future fractional weights and continuous real landing angles matching sector areas',()=>{
    const entries=[{value:'a',weight:1.5},{value:'b',weight:.5}]
    expect(weightedSectors(entries).map(e=>[e.start,e.end])).toEqual([[0,270],[270,360]])
    for(const sample of [0,.1,.5,.75,.999999]){
      const r=rollWeighted(entries,()=>sample)
      expect(r.travel).toBeGreaterThanOrEqual(1080);expect(r.travel).toBeLessThan(1440)
      expect(rolledValue(r)).toBe(sample<.75?'a':'b')
    }
    expect(rollWeighted(SLOTCHA_TYPES,()=>.123456).to).not.toBe(0)
    for(const sample of [-1,1,NaN,Infinity])expect(()=>rollWeighted(entries,()=>sample)).toThrow()
    expect(()=>weightedSectors([{value:1,weight:0}])).toThrow()
  })
  it('uses exact decimal base ranges, not floating point arithmetic',()=>{
    expect(SLOTCHA_BASES.pies.map(e=>e.value)).toEqual(['1','2','3','4','5','6','7','8','9','10'])
    expect(SLOTCHA_BASES.rotations.map(e=>e.value)).toEqual(['0.1','0.2','0.3','0.4','0.5','0.6','0.7','0.8','0.9','1'])
    expect(SLOTCHA_BASES.addition.map(e=>e.value)).toEqual(['0.5','1','1.5','2','2.5','3','3.5','4','4.5','5'])
    expect(SLOTCHA_BASES.multiplier.map(e=>e.value)).toEqual(['1.6','1.7','1.8','1.9','2','2.1','2.2','2.3','2.4','2.5'])
  })
})
describe('durable four-stage acquisition and playable rolled bases',()=>{
  it('takes 16 seconds including holds, is explicitly free without a cooldown after Claim, and claims once without earnings',()=>{
    const s=unlocked(), random=vi.fn(samples([.5,.99,0,.35])), next=acceptSlotcha(s,1000,random)
    expect(random).toHaveBeenCalledTimes(10);expect(s.slots).toHaveLength(5)
    expect(settleAndClaim(next,15999)).toBe(next)
    const done=settleAndClaim(decodeSave(encodeSave(next)),16000), slot=done.slots.at(-1)!
    expect(slot).toMatchObject({id:'s6',definitionId:'rotation',baseValue:'0.4',quality:5,purity:1,tier:1,level:1})
    expect(done.inventory).toContain(slot.id);expect(done.notifications.inventorySlots).toContain(slot.id);expect(done.notifications.buildSlots).toContain(slot.id)
    expect([done.pies,done.rotations,done.lifetimePies,done.lifetimeRotations]).toEqual(['0','0','0','0'])
    expect(done.slotcha).toMatchObject({accepted:1,settled:1,pending:null,readyAt:0,lastSlotId:'s6'})
    expect(settleAndClaim(done,16000)).toBe(done);expect(()=>acceptSlotcha(done,done.slotcha.readyAt,()=>0)).toThrow('cannot afford');done.rotations=done.lifetimeRotations='1000';expect(acceptSlotcha(done,done.slotcha.readyAt,()=>0).slotcha.accepted).toBe(2)
    expect(()=>acceptSlotcha(next,2000,()=>0)).toThrow(/already/)
  })
  it('rolls addition and multiplication using their own base instead of changing shared definitions',()=>{
    const add=settleAndClaim(acceptSlotcha(unlocked(),0,samples([.6,0,0,0])),16000)
    add.rotations=add.lifetimeRotations='1000'
    const mult=settleAndClaim(acceptSlotcha(add,add.slotcha.readyAt,samples([.9,0,0,.99])),16000)
    expect(mult.slots.at(-2)).toMatchObject({definitionId:'add2',baseValue:'0.5'})
    expect(slotValue(mult,'s6')).toBe('0.6');expect(slotValue(mult,'s7')).toBe('2.525')
    expect(slotCapacity(mult.slots.at(-2)!)).toBe(1)
    expect(freshState().slots[0].baseValue).toBe('1')
  })
  it('makes rotation resource slots usable and charges at least one pie for small-base levels',()=>{
    let s=settleAndClaim(acceptSlotcha(unlocked(),0,samples([.5,0,0,0])),16000)
    const slot=s.slots.at(-1)!
    expect(slotCost(1,slot)).toEqual({pies:'1'});s.pies=s.lifetimePies='2'
    expect(slotLevelQuote(s,slot,'max')).toMatchObject({count:2,to:3,costs:{pies:'2'}})
    s=transact(s,{type:'upgrade-slot',slotId:slot.id,mode:'max'})
    expect(s.slots.at(-1)?.level).toBe(3);expect(s.pies).toBe('0')
    s.upgrades[UPGRADE.anotherOne]=1
    s=transact(s,{type:'swap',wheelId:'main',position:0,inventorySlotId:slot.id})
    const spin=acceptSpin(s,0,()=>0), done=settleSpin(spin,3000)
    expect(spin.pending!.landings[0].effect).toMatchObject({currency:'rotations',value:'0.1'})
    expect(done.pies).toBe('0');expect(done.rotations).toBe('3.425') // 1125° /360 + intrinsic .1×3; initial orientation is 315°.
  })
  it('retains capacity restrictions for high-cost rolled slots without changing the starter frame',()=>{
    const s=settleAndClaim(acceptSlotcha(unlocked(),0,()=>.999999),16000)
    // Last type is multiplier. A separately rolled pie with q=p=5/base=10 costs 5.
    s.rotations=s.lifetimeRotations='1000'
    const pies=settleAndClaim(acceptSlotcha(s,s.slotcha.readyAt,samples([0,.999999,.999999,.999999])),16000)
    const slot=pies.slots.at(-1)!;expect(slotCapacity(slot)).toBe(5)
    pies.upgrades[UPGRADE.anotherOne]=1
    const before=structuredClone(pies)
    expect(()=>transact(pies,{type:'swap',wheelId:'main',position:0,inventorySlotId:slot.id})).toThrow(/capacity/)
    expect(pies).toEqual(before)
  })
  it('reserves the final inventory position against simultaneous support-unlock grants',()=>{
    const state=unlocked();state.pies='100';state.lifetimePies='100'
    for(let i=6;i<=255;i++){const slot=createSlot('s'+i,'pie1');state.slots.push(slot);state.inventory.push(slot.id)}
    state.nextSlot=256
    const pending=acceptSlotcha(state,0,()=>0),before=structuredClone(pending)
    expect(()=>transact(pending,{type:'buy-global',upgradeId:UPGRADE.anotherOne,mode:1})).toThrow(/limit/)
    expect(pending).toEqual(before)
    const done=settleAndClaim(pending,16000);expect(done.slots).toHaveLength(256)
    expect(()=>acceptSlotcha(done,done.slotcha.readyAt,()=>0)).toThrow(/limit/)
  })
  it('preserves existing schema-9 bases, payments and accepted payouts without another reset',()=>{
    const old=decodeSave(v9.pending)
    expect(old.version).toBe(freshState().version);expect(old.revision).toBe(v9.pending.revision+25)
    expect(old.slots.map(s=>s.baseValue)).toEqual(['1','3','1','3','1','2','2'])
    expect(old.slotcha).toMatchObject({accepted:0,settled:0,pending:null})
    expect(old.pending?.pies.value).toBe('31.4496');expect(settleSpin(old,3000).pies).toBe('31.4496')
    expect(decodeSave(encodeSave(old))).toEqual(old)
  })
  it('refuses malformed frozen results/geometry and unknown roll versions before touching progress',()=>{
    const state=acceptSlotcha(unlocked(),0,()=>.3), wire=encodeSave(state)
    expect(decodeSave(wire)).toEqual(state)
    for(const mutate of [
      (w:typeof wire)=>{w.slotcha.pending!.quality.i=99},
      (w:typeof wire)=>{w.slotcha.pending!.type.a[2]+=5},
      (w:typeof wire)=>{w.slotcha.pending!.base.e[0][0]=['0',0]},
      (w:typeof wire)=>{w.slotcha.pending!.purity.e[0][1]=-1},
      (w:typeof wire)=>{w.slotcha.settled=1},
    ]){const bad=structuredClone(wire);mutate(bad);expect(()=>decodeSave(bad)).toThrow()}
    const newer=structuredClone(wire);Object.assign(newer.slotcha.pending!,{v:9})
    expect(()=>decodeSave(newer)).toThrow(/newer/)
    Object.assign(newer,{upgrades:{future:1}});expect(()=>decodeSave(newer)).toThrow(/newer/)
    for (const old of [v9.fresh]) expect(()=>decodeSave({...old,encoding:2})).toThrow(/newer/)
    const invalid=structuredClone(state.slotcha);invalid.pending!.stageMs=2500 as 3000
    expect(()=>validateSlotcha(invalid)).toThrow()
  })
  it('checks the unlock, finite time, cooldown, and reserved inventory room without consuming randomness',()=>{
    expect(()=>acceptSlotcha(freshState(),0,()=>0)).toThrow(/Unlock/)
    expect(()=>acceptSlotcha(unlocked(),NaN,()=>0)).toThrow()
    const s=unlocked();s.slotcha.freeUsed=1;s.slotcha.readyAt=60000
    expect(()=>acceptSlotcha(s,59999,()=>{throw Error('Must not roll')})).toThrow(/Wait/)
  })
})
describe('runtime and screen',()=>{
  async function fixture(repository=new SaveRepository(new IDBFactory(),'slotcha-runtime')){
    await repository.save(unlocked(),null)
    let mono=0,wall=100000
    const random=vi.fn(()=>.3),clock={mono:()=>mono,wall:()=>wall}, game=new GameController(repository,clock,random)
    await game.activate()
    return {game,random,repository,clock,advance:(ms:number)=>{mono+=ms;wall+=ms},jump:(ms:number)=>{wall+=ms}}
  }
  it('serializes spam clicks, resumes without rerolling and settles once after navigation/reload',async()=>{
    const f=await fixture()
    await Promise.all(Array.from({length:30},()=>f.game.rollSlot()))
    expect(f.random).toHaveBeenCalledTimes(10)
    f.advance(5999);await f.game.tick();expect(f.game.getSnapshot().state?.slots).toHaveLength(5)
    const reloaded=new GameController(f.repository,f.clock,()=>{throw Error('Must not reroll')})
    await reloaded.activate();expect(reloaded.getSlotchaElapsed()).toBe(5999)
    f.advance(10000);await reloaded.tick();expect(reloaded.getSnapshot().state?.slots).toHaveLength(5)
    f.advance(1);await Promise.all([reloaded.tick(),reloaded.tick()]);await reloaded.chooseSlot('claim');expect(reloaded.getSnapshot().state?.slots).toHaveLength(6)
    await reloaded.activate();f.advance(100000);await reloaded.tick();expect(reloaded.getSnapshot().state?.slots).toHaveLength(6)
    f.repository.close()
  })
  it('does not let wall-clock changes shorten active rolls and allows independent play spins',async()=>{
    const f=await fixture();await f.game.rollSlot();f.jump(86400000);await f.game.tick()
    expect(f.game.getSlotchaElapsed()).toBe(0)
    await f.game.spin();f.advance(3000);await f.game.tick()
    expect(f.game.getSnapshot().state?.settled).toBe(1);expect(f.game.getSnapshot().state?.slots).toHaveLength(5)
    f.advance(13000);await f.game.tick();await f.game.chooseSlot('claim');expect(f.game.getSnapshot().state?.slots).toHaveLength(6)
    expect(f.game.getSnapshot().state?.pies).toBe('3');f.repository.close()
  })
  it('preserves accepted pending data when the final grant cannot be saved',async()=>{
    class Failure extends SaveRepository { fail=false; override async save(state:ReturnType<typeof freshState>,revision:number|null){if(this.fail)throw Error('Disk fixture');return super.save(state,revision)} }
    const repository=new Failure(new IDBFactory(),'slotcha-failure'), f=await fixture(repository)
    await f.game.rollSlot();repository.fail=true;f.advance(16000);await f.game.tick()
    expect(f.game.getSnapshot()).toMatchObject({mode:'error',feedback:{kind:'storage'},state:{slots:expect.any(Array)}})
    expect(f.game.getSnapshot().state?.slots).toHaveLength(5)
    repository.fail=false
    const retry=new GameController(repository,f.clock,()=>{throw Error('Must not reroll')});await retry.activate();await retry.tick();await retry.chooseSlot('claim')
    expect(retry.getSnapshot().state?.slots).toHaveLength(6);repository.close()
  })
  it.each([[0,'Slot Type'],[2999,'Slot Type'],[3000,'Slot Type'],[3999,'Slot Type'],[4000,'Quality'],[6999,'Quality'],[7000,'Quality'],[7999,'Quality'],[8000,'Purity'],[10999,'Purity'],[11000,'Purity'],[11999,'Purity'],[12000,'Base Value'],[14999,'Base Value'],[15000,'Base Value'],[15999,'Base Value']])('reveals stage %s at its exact three-second boundary', (elapsed,heading)=>{
    const state=acceptSlotcha(unlocked(),0,()=>.3)
    const view:View={state,mode:'active',busy:false,message:'',saved:true,canRecover:false,showResult:false,feedback:null,diagnostics:[]}
    const html=renderToStaticMarkup(<Slotcha view={view} elapsed={()=>Number(elapsed)} rollSlot={()=>{}} reduced />)
    expect(html).toContain('<h2>'+heading+'</h2>')
  })
  it('classifies a locked acquisition as an ordinary rejection, not an internal failure or cheat flag',async()=>{
    const repository=new SaveRepository(new IDBFactory(),'slotcha-locked')
    const game=new GameController(repository,{mono:()=>0,wall:()=>0},()=>0)
    await game.activate();await game.rollSlot()
    expect(game.getSnapshot()).toMatchObject({mode:'active',feedback:{kind:'rule'}})
    expect(game.getSnapshot().state?.diagnostics).toEqual([]);repository.close()
  })
  it('shows a single free purchase, four parameter fields, and no hosted simulation button',()=>{
    const view:View={state:unlocked(),mode:'active',busy:false,message:'',saved:true,canRecover:false,showResult:false,feedback:null,diagnostics:[]}
    const html=renderToStaticMarkup(<Slotcha view={view} elapsed={()=>0} rollSlot={()=>{}} reduced />)
    expect(html).toContain('Purchase Slot: Free');expect(html).toContain('Slot Roll Results');expect(html).toContain('Base Value')
    expect(html).not.toContain('Simulate 100 Slots')
  })
})

async function dbRecord(factory: IDBFactory,key:string,value?:unknown) {
  const db=await new Promise<IDBDatabase>(resolve=>{const r=factory.open('slotcha-checkpoints',1);r.onsuccess=()=>resolve(r.result)})
  let result:unknown
  try { await new Promise<void>((resolve,reject)=>{const tx=db.transaction('saves',value===undefined?'readonly':'readwrite'),store=tx.objectStore('saves');const request=value===undefined?store.get(key):store.put(value,key);tx.oncomplete=()=>{result=request.result;resolve()};tx.onabort=()=>reject(tx.error)}) } finally {db.close()}
  return result
}
describe('preserving Slotcha checkpoint boundary',()=>{
  it('protects an unknown newer Slotcha backup without overwriting either checkpoint',async()=>{
    const factory=new IDBFactory(),repo=new SaveRepository(factory,'slotcha-checkpoints');await repo.open()
    const current=encodeSave(unlocked()),backup=encodeSave(acceptSlotcha(unlocked(),0,()=>0))
    Object.assign(backup.slotcha.pending!,{v:9})
    await dbRecord(factory,'current',current);await dbRecord(factory,'backup',backup)
    try {
      expect(await repo.load()).toMatchObject({kind:'blocked',checkId:'SAVE_NEWER'})
      expect(await dbRecord(factory,'current')).toEqual(current);expect(await dbRecord(factory,'backup')).toEqual(backup)
    } finally {repo.close()}
  })
})
