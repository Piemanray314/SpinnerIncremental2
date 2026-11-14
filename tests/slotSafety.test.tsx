import {CloudAccountProvider} from '../src/ui/CloudAccountProvider'
import {describe,it,expect,vi,afterEach} from 'vitest'
import {IDBFactory} from 'fake-indexeddb'
import {renderToStaticMarkup} from 'react-dom/server'
import {freshState,transact,acceptSpin} from '../src/game/engine'
import {feedProgress} from '../src/game/feed'
import {UPGRADE} from '../src/content/upgradeIds'
import {SLOT_RESCUE_COOLDOWN} from '../src/game/slotRescue'
import {scrapConfirmation,scrapValue} from '../src/game/scrapping'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {SaveRepository} from '../src/persistence/repository'
import {GameController} from '../src/runtime/controller'
import {screenUnlocked} from '../src/game/guide'
import {LowSlotRecovery} from '../src/ui/LowSlotRecovery'
import {Settings} from '../src/ui/Settings'
import type {GameState} from '../src/game/types'
afterEach(()=>vi.unstubAllGlobals())
const rng=()=>.3
function ready(){const s=freshState();s.upgrades[UPGRADE.spinningForSlots]=1;s.slotcha.giftGranted=true;s.guide={step:12,welcomeDismissed:true};return s}
function low(s:GameState=ready()):GameState{const slot=s.slots.find(slot=>slot.definitionId==='pie1')!;return {...s,slots:[slot],inventory:[],wheels:s.wheels.map(w=>({...w,slots:w.slots.map((_,i)=>i===0?slot.id:null)}))}}
describe('slot safety and recovery',()=>{
 it('shows Settings on a fresh save, but hides the scrap preference until its unlock',()=>{
  vi.stubGlobal('location',{search:'',href:'http://localhost/'});const s=freshState();expect(screenUnlocked(s,'Settings')).toBe(true);expect(renderToStaticMarkup(<CloudAccountProvider><Settings state={s} disabled={false} action={()=>{}}/></CloudAccountProvider>)).not.toContain('Confirm Before Scrapping');s.upgrades[UPGRADE.spinningForSlots]=1;expect(renderToStaticMarkup(<CloudAccountProvider><Settings state={s} disabled={false} action={()=>{}}/></CloudAccountProvider>)).toContain('Confirm Before Scrapping')
 })
 it('scraps the exact equipped slot atomically with normal salvage and rejects stale positions and spin locks',()=>{
  const s=ready(),before=structuredClone(s),slot=s.slots[0],count=scrapConfirmation(s,'slot',slot.id).count,earned=scrapValue(s,'slot',slot.id)
  const n=transact(s,{type:'scrap-equipped',wheelId:'main',position:0,slotId:slot.id,confirmedCount:count});expect(n.slots.some(s=>s.id===slot.id)).toBe(false);expect(n.wheels[0].slots[0]).toBeNull();expect(n.inventory).not.toContain(slot.id);expect(n.scraps).toBe(earned);expect(n.prestige.earned.scraps).toBe(earned);expect(n.revision).toBe(s.revision+1);expect(s).toEqual(before);expect(decodeSave(encodeSave(n))).toEqual(n)
  expect(()=>transact(s,{type:'scrap-equipped',wheelId:'main',position:1,slotId:slot.id})).toThrow('changed');expect(()=>transact(acceptSpin(s,1000,rng),{type:'scrap-equipped',wheelId:'main',position:0,slotId:slot.id,confirmedCount:count})).toThrow('spin');expect(()=>transact(low(),{type:'scrap-equipped',wheelId:'main',position:0,slotId:'s1'})).toThrow('at least one')
 })
 it('persists the confirmation opt-out without removing last-Resource protection',()=>{
  let s=ready();s=transact(s,{type:'confirm-scrapping',enabled:false});expect(decodeSave(encodeSave(s)).confirmScrapping).toBe(false);expect(()=>transact(s,{type:'scrap',kind:'slot',id:'s5'})).not.toThrow();expect(()=>transact(low(s),{type:'scrap-equipped',wheelId:'main',position:0,slotId:'s1'})).toThrow('at least one')
 })
 it('grants the five starter and four Slotcha slots once, preserves placement and uses a saved 24-hour deadline',()=>{
  const s=low(),before=structuredClone(s),n=transact(s,{type:'rescue-slots',now:1000},rng);expect(n.slots).toHaveLength(10);expect(n.inventory).toHaveLength(9);expect(new Set(n.slots.map(s=>s.id)).size).toBe(10);expect(n.wheels).toEqual(s.wheels);expect(n.nextSlot).toBe(s.nextSlot+9);expect(n.slots.slice(1).map(s=>s.baseValue)).toEqual(['1','3','1','3','1','2.5','1.5','3','1.8']);expect(n.slotRescueReadyAt).toBe(1000+SLOT_RESCUE_COOLDOWN);expect(s).toEqual(before)
  const again=low(decodeSave(encodeSave(n)));expect(()=>transact(again,{type:'rescue-slots',now:n.slotRescueReadyAt-1},rng)).toThrow('not ready');expect(transact(again,{type:'rescue-slots',now:n.slotRescueReadyAt},rng).slots).toHaveLength(10)
  n.lifetimePies='1e+20';n.prestige.earned={pies:'1e+20',rotations:'1e+20',scraps:'1e+20',muffins:'0'};const fed=feedProgress(n,2000,rng,true);expect(fed.slotRescueReadyAt).toBe(n.slotRescueReadyAt);expect(fed.confirmScrapping).toBe(n.confirmScrapping)
 })
 it('keeps pending outcomes, rejects the gift above two total slots, and hides its button during cooldown',()=>{
  const s=acceptSpin(low(),1000,rng),n=transact(s,{type:'rescue-slots',now:1000},rng);expect(n.pending).toEqual(s.pending);expect(decodeSave(encodeSave(n)).pending).toEqual(s.pending);expect(()=>transact(ready(),{type:'rescue-slots',now:1000},rng)).toThrow('enough')
  const eligible=renderToStaticMarkup(<LowSlotRecovery state={low()} disabled={false} action={()=>{}}/>);expect(eligible).toContain('You are low on slots, huh...');expect(renderToStaticMarkup(<LowSlotRecovery state={{...low(),slotRescueReadyAt:Date.now()+10000}} disabled={false} action={()=>{}}/>)).toBe('')
 })
 it('migrates schema24 once with pending rewards preserved and archives both originals',async()=>{
  const s=acceptSpin(ready(),1000,rng),wire=encodeSave(s),{confirmScrapping:_,slotRescueReadyAt:__,...old}=wire;void _;void __;delete (old as Partial<typeof old>).wheelcha; if(s.pending){s.pending.calculationVersion=18;for(const l of s.pending.landings)delete l.wheelBaseCriticalChance;old.pending!.v=18;for(const l of old.pending!.l)delete l.x;}const raw={...old,version:24},n=decodeSave(raw);expect(n.confirmScrapping).toBe(true);expect(n.slotRescueReadyAt).toBe(0);expect(n.revision).toBe(s.revision+8);expect(n.pending).toEqual(s.pending)
  const factory=new IDBFactory(),repo=new SaveRepository(factory,'safety-migrate');await repo.open();const db=await new Promise<IDBDatabase>(resolve=>{const r=factory.open('safety-migrate',1);r.onsuccess=()=>resolve(r.result)});await new Promise<void>(resolve=>{const t=db.transaction('saves','readwrite');t.objectStore('saves').put(raw,'current');t.objectStore('saves').put(raw,'backup');t.oncomplete=()=>resolve()});const loaded=await repo.load();expect(loaded).toMatchObject({kind:'ready',state:{version:freshState().version,revision:s.revision+8}});expect(await repo.load()).toEqual(loaded);const archive=await new Promise(resolve=>{const r=db.transaction('saves').objectStore('saves').get('pre-slot-safety-v25');r.onsuccess=()=>resolve(r.result)});expect(archive).toEqual({current:raw,backup:raw});repo.close();db.close()
 })
 it('retains the old save and cooldown when the rescue write fails',async()=>{
  class Failing extends SaveRepository{fail=false;override async save(s:GameState,r:number|null){if(this.fail)throw Error('Disk fixture');return super.save(s,r)}}
  const repo=new Failing(new IDBFactory(),'rescue-failure'),s=low();await repo.save(s,null);const game=new GameController(repo,{mono:()=>0,wall:()=>1000},rng);await game.activate();repo.fail=true;await game.action({type:'rescue-slots',now:0});expect(game.getSnapshot().mode).toBe('error');expect(game.getSnapshot().state!.slots).toHaveLength(1);expect(game.getSnapshot().state!.slotRescueReadyAt).toBe(0);repo.fail=false;await game.activate();await game.action({type:'rescue-slots',now:0});expect(game.getSnapshot().state!.slotRescueReadyAt).toBe(1000+SLOT_RESCUE_COOLDOWN);repo.close()
 })
})

vi.mock('../src/runtime/browser',()=>({game:{getSnapshot:vi.fn()},startBrowserRuntime:vi.fn(),stopBrowserRuntime:vi.fn()}))
