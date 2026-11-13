import {sourceRecords} from './fixtures/sourceRecords'
import {V20_UPGRADE_IDS} from '../src/content/upgradeIds'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {BuildEditor} from '../src/ui/BuildEditor'
import {describe,it,expect} from 'vitest'
import {IDBFactory} from 'fake-indexeddb'
import {freshState,acceptSpin,transact} from '../src/game/engine'
import {autoSpinIntervalMs} from '../src/game/automation'
import {UPGRADE} from '../src/content/upgradeIds'
import {globalCost} from '../src/game/costs'
import {GameController} from '../src/runtime/controller'
import {SaveRepository} from '../src/persistence/repository'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {acceptSlotcha,settleSlotcha} from '../src/game/slotcha'
import {claimSlotcha} from '../src/game/slotchaChoice'
import {defaultFilters,matchesSlotFilters,matchesWheelFilters,nextPlacement,placementLabel} from '../src/ui/itemFilters'
import {fullBuild} from './fixtures/build'
import type {CollectionFilters} from '../src/ui/itemFilters'
function funded(){const s=freshState();s.guide.step=12;s.pies=s.lifetimePies='1000000000000000';s.rotations=s.lifetimeRotations='10000';s.upgrades[UPGRADE.infiniteEnergyGlitch]=1;return s}
async function runtime(level=0){const repository=new SaveRepository(new IDBFactory(),'automation');const s=funded();s.automatic=true;s.upgrades[UPGRADE.autospinInterval]=level;await repository.save(s,null);let time=0;const game=new GameController(repository,{mono:()=>time,wall:()=>100000+time},()=>.3);await game.activate();return{game,repository,advance:(ms:number)=>{time+=ms}}}
describe('owner-requested pacing and collection changes',()=>{
 it('prices every Autospin Interval level in pies, caps at eighteen, and preserves exactly-once purchases',()=>{
  const s=funded();expect(globalCost(UPGRADE.autospinInterval,0)).toEqual({pies:'1000000'});expect(globalCost(UPGRADE.autospinInterval,17)).toEqual({pies:'1e+23'});expect(()=>globalCost(UPGRADE.autospinInterval,18)).toThrow()
  const bought=transact(s,{type:'buy-global',upgradeId:UPGRADE.autospinInterval,mode:1});expect(bought.upgrades[UPGRADE.autospinInterval]).toBe(1);expect(bought.pies).toBe('999999999000000');expect(bought.upgradeSpending[UPGRADE.autospinInterval]).toEqual({pies:'1000000'});expect(autoSpinIntervalMs(bought)).toBe(9500)
  const rich=funded();rich.pies=rich.lifetimePies='1e+30';const max=transact(rich,{type:'buy-global',upgradeId:UPGRADE.autospinInterval,mode:'max'});expect(max.upgrades[UPGRADE.autospinInterval]).toBe(18);expect(autoSpinIntervalMs(max)).toBe(1000);expect(()=>transact(max,{type:'buy-global',upgradeId:UPGRADE.autospinInterval,mode:1})).toThrow('Maximum level');expect(max.upgrades[UPGRADE.autospinInterval]).toBe(18)
 })
 it.each([[0,10000],[1,9500],[18,1000]])('waits the full interval at level %i without overlapping a pending spin',async(level,delay)=>{
  const f=await runtime(level);try{f.advance(delay-1);await f.game.tick();expect(f.game.getSnapshot().state!.accepted).toBe(0);f.advance(1);await f.game.tick();expect(f.game.getSnapshot().state!.accepted).toBe(1);await f.game.tick();expect(f.game.getSnapshot().state!.accepted).toBe(1)}finally{await f.game.release();f.repository.close()}
 })
 it('starts its next wait after settlement, and a purchased interval shortens an existing wait from its original anchor',async()=>{
  const f=await runtime();try{f.advance(9000);await f.game.action({type:'buy-global',upgradeId:UPGRADE.autospinInterval,mode:1});f.advance(499);await f.game.tick();expect(f.game.getSnapshot().state!.pending).toBeNull();f.advance(1);await f.game.tick();expect(f.game.getSnapshot().state!.accepted).toBe(1);f.advance(3000);await f.game.tick();expect(f.game.getSnapshot().state!.settled).toBe(1);f.advance(9499);await f.game.tick();expect(f.game.getSnapshot().state!.accepted).toBe(1);f.advance(1);await f.game.tick();expect(f.game.getSnapshot().state!.accepted).toBe(2)}finally{await f.game.release();f.repository.close()}
 })
 it('retains existing Scrap unlocks and actual payments while preserving an accepted Play through schema20 and rules2',()=>{
  const s=funded();s.upgrades[UPGRADE.spinningForSlots]=1;s.upgrades[UPGRADE.slottingForScraps]=1;s.upgradeSpending[UPGRADE.slottingForScraps]={scraps:'10'};s.lifetimeScraps='10';const accepted=acceptSpin(s,1000,()=>.3);accepted.pending!.calculationVersion=15;for(const landing of accepted.pending!.landings)delete landing.wheelBaseCriticalChance;delete accepted.pending!.feeds;delete accepted.pending!.muffins;const wire=sourceRecords(encodeSave(accepted),V20_UPGRADE_IDS) as unknown as Record<string,unknown>;wire.version=20;wire.rulesRevision='rules-2';delete (wire.upgrades as Record<string,unknown>)[UPGRADE.autospinInterval];delete(wire.upgradeSpending as Record<string,unknown>)[UPGRADE.autospinInterval];
  const migrated=decodeSave(wire);expect(migrated.version).toBe(freshState().version);expect(migrated.rulesRevision).toBe('rules-4');expect(migrated.upgrades[UPGRADE.autospinInterval]).toBe(0);expect(migrated.upgradeSpending[UPGRADE.autospinInterval]).toEqual({});expect(migrated.upgradeSpending[UPGRADE.slottingForScraps]).toEqual({scraps:'10'});expect(migrated.upgrades[UPGRADE.slottingForScraps]).toBe(1);expect(migrated.pies).toBe(accepted.pies);expect(migrated.pending).toEqual(accepted.pending);expect(decodeSave(encodeSave(migrated))).toEqual(migrated)
 })
 it('charges a quintillion pies for new Scrap unlocks and leaves scraps alone',()=>{
  const s=funded();s.pies=s.lifetimePies='1000000000000000001';s.upgrades[UPGRADE.spinningForSlots]=1;const bought=transact(s,{type:'buy-global',upgradeId:UPGRADE.slottingForScraps,mode:1});expect(globalCost(UPGRADE.slottingForScraps,0)).toEqual({pies:'1000000000000000000'});expect(bought.pies).toBe('1');expect(bought.scraps).toBe(s.scraps);expect(bought.upgradeSpending[UPGRADE.slottingForScraps]).toEqual({pies:'1000000000000000000'})
 })
 it('preserves previously accepted minute and zero cooldowns on Claim',()=>{
  const s=funded();s.upgrades[UPGRADE.spinningForSlots]=1;s.slotcha.giftGranted=true;const rolling=acceptSlotcha(s,0,()=>.3);rolling.slotcha.pending!.cooldownMs=60000;expect(rolling.slotcha.pending!.cooldownMs).toBe(60000);const offer=settleSlotcha(rolling,16000);expect(offer.slotcha.readyAt).toBe(0);const claimed=claimSlotcha(offer,20000);expect(claimed.slotcha.readyAt).toBe(80000);expect(()=>acceptSlotcha(claimed,79999,()=>.3)).toThrow('Wait');expect(acceptSlotcha(claimed,80000,()=>.3).slotcha.accepted).toBe(2);
  const legacy=structuredClone(rolling);legacy.slotcha.pending!.cooldownMs=0;const preserved=decodeSave(encodeSave(legacy));expect(claimSlotcha(settleSlotcha(preserved,16000),20000).slotcha.readyAt).toBe(0)
 })
 it('cycles active wheel scopes and follows stable IDs through reordering and removal',()=>{
  const s=fullBuild(),ids=[s.loadout.mainWheelId,...s.loadout.supportWheelIds];let current:CollectionFilters['placement']='All Owned';const labels=[];for(let i=0;i<6;i++){current=nextPlacement(current,ids);labels.push(placementLabel(current,ids))}expect(labels).toEqual(['Available','Equipped','Wheel 1','Wheel 2','Wheel 3','All Owned']);
  const filter={...defaultFilters(),placement:'wheel:add' as const};expect(s.slots.filter(slot=>matchesSlotFilters(s,slot,filter)).map(slot=>slot.id)).toEqual(['s6']);expect(s.wheels.filter(w=>matchesWheelFilters(s,w,filter)).map(w=>w.id)).toEqual(['add']);s.loadout.supportWheelIds.reverse();expect(placementLabel(filter.placement,[s.loadout.mainWheelId,...s.loadout.supportWheelIds])).toBe('Wheel 3');expect(s.slots.filter(slot=>matchesSlotFilters(s,slot,filter)).map(slot=>slot.id)).toEqual(['s6']);s.loadout.supportWheelIds=[];expect(placementLabel(filter.placement,[s.loadout.mainWheelId])).toBe('All Owned');expect(nextPlacement(filter.placement,[s.loadout.mainWheelId])).toBe('Available');expect(s.slots.filter(slot=>matchesSlotFilters(s,slot,filter))).toHaveLength(s.slots.length)
 })
})

it('archives both original schema20 checkpoints and upgrades the new domain exactly once',async()=>{
 const factory=new IDBFactory(),repo=new SaveRepository(factory,'v21-archive');await repo.open();const db=await new Promise<IDBDatabase>(resolve=>{const r=factory.open('v21-archive',1);r.onsuccess=()=>resolve(r.result)});
 const raw=sourceRecords(encodeSave(funded()),V20_UPGRADE_IDS) as unknown as Record<string,unknown>;raw.version=20;raw.rulesRevision='rules-2';delete(raw.upgrades as Record<string,unknown>)[UPGRADE.autospinInterval];delete(raw.upgradeSpending as Record<string,unknown>)[UPGRADE.autospinInterval];
 const read=(key:string)=>new Promise<unknown>(resolve=>{const r=db.transaction('saves').objectStore('saves').get(key);r.onsuccess=()=>resolve(r.result)});
 try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('saves','readwrite'),store=tx.objectStore('saves');store.put(raw,'current');store.put(raw,'backup');tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error)});const loaded=await repo.load();expect(loaded).toMatchObject({kind:'ready',state:{version:freshState().version,rulesRevision:'rules-4'}});expect(await read('pre-autospin-interval-v21')).toEqual({current:raw,backup:raw});expect(await repo.load()).toEqual(loaded)}finally{db.close();repo.close()}
})
it('puts the spin lock warning beside the Build title and hides it again when idle',()=>{
 const s=fullBuild(),render=(state:typeof s)=>renderToStaticMarkup(createElement(BuildEditor,{state,disabled:false,action:()=>{},openItem:()=>{}}));expect(render(s)).toContain('<h1>Build</h1>');expect(render(s)).not.toContain('Cannot be edited during a wheel spin');expect(render(acceptSpin(s,1000,()=>.3))).toContain('<h1>Build<small class="build-spin-warning">Cannot be edited during a wheel spin</small></h1>')
})
