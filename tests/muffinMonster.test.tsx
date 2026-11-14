import {renderToStaticMarkup} from 'react-dom/server'
import {Slotcha} from '../src/ui/Slotcha'
import {feedFrame} from '../src/presentation/feedAnimation'
import {createSlot} from '../src/game/entities'
import {generateRetainedSlotchaV6} from '../src/game/slotcha'
import {describe,it,expect,vi} from 'vitest'
import {IDBFactory} from 'fake-indexeddb'
import {freshState,acceptSpin,settleSpin,transact} from '../src/game/engine'
import {feedGain,feedProblem,addPassiveMuffins,muffinIds} from '../src/game/muffins'
import {feedProgress,autoBuy} from '../src/game/feed'
import {globalCost} from '../src/game/costs'
import {UPGRADE,V21_UPGRADE_IDS} from '../src/content/upgradeIds'
import {amount,decimal} from '../src/game/numbers'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {validateSave} from '../src/persistence/schema'
import {SaveRepository} from '../src/persistence/repository'
import {acceptSlotcha,settleSlotcha} from '../src/game/slotcha'
import {claimSlotcha,rerollSlotcha} from '../src/game/slotchaChoice'
import {currentSlotchaPrice,freeSlotchaRemaining} from '../src/game/slotchaPricing'
import {slotchaDuration} from '../src/game/slotchaTiming'
import {screenUnlocked} from '../src/game/guide'
import {validateCatalog} from '../src/content/validation'
import {GameController} from '../src/runtime/controller'
const random=()=>.3
function ready(){const s=freshState();s.guide={step:13,welcomeDismissed:true};s.pies=s.lifetimePies='100000000000000000000';s.rotations=s.lifetimeRotations='100000000000000000000';s.scraps=s.lifetimeScraps='100000000000000000000';s.prestige.earned={pies:s.pies,rotations:s.rotations,scraps:s.scraps,muffins:'0'};return s}
describe('Muffin Monster',()=>{
 it('has valid permanent category03 IDs and exact new scrap/flavor prices',()=>{
  expect(()=>validateCatalog()).not.toThrow();expect(muffinIds().every(id=>id.startsWith('003'))).toBe(true)
  expect([0,1,2,3].map(x=>globalCost(UPGRADE.highQuality,x).scraps)).toEqual(['2','3','10','76'])
  expect([0,1,2,3].map(x=>globalCost(UPGRADE.qualityCheck,x).scraps)).toEqual(['5','7','50','1153'])
  expect(globalCost(UPGRADE.slottingForScraps,0)).toEqual({pies:'1000000000000000000'})
  expect([0,1,2].map(x=>globalCost(UPGRADE.appleMuffin,x).muffins)).toEqual(['1','2','3'])
  expect([0,1,2].map(x=>globalCost(UPGRADE.lemonMuffin,x).muffins)).toEqual(['1','1','1'])
 })
 it('requires positive k, clamps zero earnings to one inside logs, and matches both formula branches',()=>{
  const s=ready();s.prestige.earned={pies:'1000000000',rotations:'1000',scraps:'1000',muffins:'0'}
  expect(feedGain(s)).toBe('0');expect(feedProblem(s)).toBe('At least 1 muffin is required to feed.')
  s.prestige.earned.scraps='100000000000';expect(feedGain(s)).toBe('4')
  s.prestige.earned={pies:'100000000000000000000',rotations:'100000000000000000000',scraps:'10000000',muffins:'0'};expect(feedGain(s)).toBe('25118')
  s.prestige.earned.scraps='1000000000000000';const expected=decimal(10).pow(decimal('4.4').plus(decimal(170).div(3).times(decimal('1.05').pow('.6').minus(1)))).floor();expect(feedGain(s)).toBe(amount(expected))
  s.prestige.earned={pies:'10000000000000000',rotations:'0',scraps:'0',muffins:'0'};expect(decimal(feedGain(s)).gte(1)).toBe(true)
 })
 it('atomically resets only the feed layer and retains permanent progress through save/reload',()=>{
  let s=ready();s.prestige.feeds=1;s.muffins=s.lifetimeMuffins='1000';s=transact(s,{type:'buy-global',upgradeId:UPGRADE.appleMuffin,mode:1});s.upgrades[UPGRADE.infiniteEnergyGlitch]=1;s.upgrades[UPGRADE.autospinInterval]=4
  const before=structuredClone(s),next=feedProgress(s,1000,random),gain=feedGain(s)
  expect(s).toEqual(before);expect(next.prestige.feeds).toBe(2);expect(next.muffins).toBe(amount(decimal(s.muffins).plus(gain)));expect(next.upgrades[UPGRADE.appleMuffin]).toBe(1);expect(next.upgradeSpending[UPGRADE.appleMuffin]).toEqual({muffins:'1'})
  expect(next.pies).toBe('0');expect(next.scraps).toBe('1');expect(next.upgrades[UPGRADE.infiniteEnergyGlitch]).toBe(1);expect(next.upgrades[UPGRADE.autospinInterval]).toBe(0);expect(next.nextSlot).toBeGreaterThan(s.nextSlot);expect(next.slots.every(slot=>!s.slots.some(old=>old.id===slot.id))).toBe(true)
  expect(next.guide.step).toBeGreaterThanOrEqual(s.guide.step);expect(screenUnlocked(next,'Build')).toBe(true);expect(screenUnlocked(next,'Slotcha')).toBe(true)
  expect(decodeSave(encodeSave(next))).toEqual({...next,last:null});expect(()=>feedProgress(next,1001,random)).toThrow();expect(validateSave(next)).toEqual(next)
 })
 it.each([3,4,6])('grants feed %i milestone benefits without inventing paid spending',count=>{
  const s=ready();s.prestige.feeds=count-1;const n=feedProgress(s,1000,random)
  expect(n.pies).toBe('1000000');expect(n.rotations).toBe('10000');expect(n.prestige.baseline.pies).toBe(s.lifetimePies);expect(n.lifetimePies).toBe(amount(decimal(s.lifetimePies).plus(1000000)))
  if(count>=4){expect(n.loadout.supportWheelIds.length).toBe(2);expect(n.wheels.length).toBe(3)}
  if(count===6){expect(n.upgrades[UPGRADE.autospinInterval]).toBe(4);expect(n.upgrades[UPGRADE.highQuality]).toBe(0);expect(n.upgrades[UPGRADE.bargain]).toBe(2);expect(n.slotcha.giftGranted).toBe(true)}
  expect(()=>encodeSave(n)).not.toThrow()
 })
 it('applies Regular then final Raisin exponent and Chocolate only to physical rotations, freezing accepted levels',()=>{
  const s=ready(),base=acceptSpin(s,0,random);s.upgrades[UPGRADE.regularMuffin]=2;s.upgrades[UPGRADE.chocolateMuffin]=3;s.upgrades[UPGRADE.raisinMuffin]=10
  const boosted=acceptSpin(s,0,random),spin=boosted.pending!
  expect(spin.pies.value).toBe(amount(decimal(base.pending!.pies.value).times(17).pow('1.01')));expect(spin.rotations.value).toBe(amount(decimal(base.pending!.rotations.value).times(7)))
  boosted.upgrades[UPGRADE.regularMuffin]=10;expect(decodeSave(encodeSave(boosted)).pending).toEqual(spin)
  const paid=settleSpin(boosted,spin.durationMs);expect(settleSpin(paid,spin.durationMs)).toBe(paid)
 })
 it('keeps Banana free rolls separate from paid progression and freezes Lemon/Fairness through rerolls',()=>{
  let s=ready();s.upgrades[UPGRADE.spinningForSlots]=1;s.upgrades[UPGRADE.bananaMuffin]=2;s.upgrades[UPGRADE.lemonMuffin]=10;s.upgrades[UPGRADE.fairnessMuffin]=1;s.upgrades[UPGRADE.slottingForScraps]=1
  for(let i=0;i<3;i++){
   expect(currentSlotchaPrice(s)).toEqual({free:true});s=acceptSlotcha(s,i*20000,random);expect(s.slotcha.pending!.version).toBe(8);expect(s.slotcha.pending!.type.entries.every(e=>e.weight===1)).toBe(true)
   expect(()=>decodeSave(encodeSave(s))).not.toThrow();s=settleSlotcha(s,slotchaDuration(s.slotcha.pending!));s=claimSlotcha(s,i*20000+16000);expect(s.slotcha.readyAt).toBe(0)
  }
  expect(freeSlotchaRemaining(s)).toBe(0);expect(currentSlotchaPrice(s)).toEqual({rotations:'1000'})
  s=acceptSlotcha(s,70000,random);s=settleSlotcha(s,16000);s=rerollSlotcha(s,87000,random);expect(()=>decodeSave(encodeSave(s))).not.toThrow();s=settleSlotcha(s,16000);s=claimSlotcha(s,104000)
  expect(s.slotcha.readyAt).toBe(164000);expect(currentSlotchaPrice(s)).toEqual({rotations:'1100'});expect(()=>acceptSlotcha(s,104001,random)).toThrow('Wait')
  const dev=acceptSlotcha(s,104001,random,{devLocal:true});expect(dev.slotcha.pending!.cooldownMs).toBe(0)
  s.prestige.feeds=3;s=acceptSlotcha(s,104001,random);expect(s.slotcha.readyAt).toBe(0);expect(s.slotcha.pending!.cooldownMs).toBe(0);expect(()=>decodeSave(encodeSave(s))).not.toThrow();s=claimSlotcha(settleSlotcha(s,16000),120001);expect(s.slotcha.readyAt).toBe(0)
 })
 it('migrates schema22/rules3 preserving old IDs, paid receipts, and frozen Play15',()=>{
  const s=ready(),wire=encodeSave(s);const old={...wire,guide:{...wire.guide,step:12},version:22,rulesRevision:'rules-3',upgradeCatalog:[...V21_UPGRADE_IDS],upgrades:Object.fromEntries(V21_UPGRADE_IDS.map(id=>[id,wire.upgrades[id]])),upgradeSpending:Object.fromEntries(V21_UPGRADE_IDS.map(id=>[id,wire.upgradeSpending[id]]))}
  delete (old as {wheelcha?:unknown}).wheelcha;const n=decodeSave(old);expect(n.version).toBe(freshState().version);expect(n.rulesRevision).toBe('rules-4');expect(n.prestige.feeds).toBe(0);expect(n.muffins).toBe('0');expect(n.pies).toBe(s.pies);expect(muffinIds().every(id=>n.upgrades[id]===0)).toBe(true);expect(decodeSave(encodeSave(n))).toEqual(n)
 })
 it('accrues fractional passive muffins only from injected loaded time',()=>{
  const s=ready();s.prestige.feeds=1000;expect(addPassiveMuffins(s,59999).muffins).toBe('0');const n=addPassiveMuffins(addPassiveMuffins(s,59999),1);expect(n.muffins).toBe(amount(decimal(feedGain(s)).div(100)));expect(n.prestige.passiveMs).toBe(0)
 })
 it('runs automation every loaded second without catch-up or offline progress and skips auto-feed animation',async()=>{
  const s=ready();s.prestige.feeds=10;s.prestige.automation.feed=true;s.prestige.automation.feedAt='1';s.prestige.hideAnimation=false
  const factory=new IDBFactory(),repo=new SaveRepository(factory,'muffin-clock');await repo.save(s,null);let mono=0,wall=100000
  const controller=new GameController(repo,{mono:()=>mono,wall:()=>wall},random);await controller.activate();await controller.tick();expect(controller.getSnapshot().state!.prestige.feeds).toBe(10)
  mono=999;wall+=999;await controller.tick();expect(controller.getSnapshot().state!.prestige.feeds).toBe(10)
  mono=1000;wall++;await controller.tick();expect(controller.getSnapshot().state!.prestige.feeds).toBe(11);expect(controller.getSnapshot().state!.prestige.animation).toBe(null)
  repo.close()
 })
 it('autobuys slot levels and independent prestige options while keeping accepted Play immutable',()=>{
  let s=ready();s.prestige.feeds=10;s.prestige.automation.levels[0]=true;s=acceptSpin(s,0,random);const pending=structuredClone(s.pending);const n=autoBuy(s,1000,random);expect(n.slots[0].level).toBeGreaterThan(1);expect(n.pending).toEqual(pending);expect(n.revision).toBe(s.revision+1)
 })
 it('does not boost rotation slots with Chocolate or lose the final pie exponent across a pending reload',()=>{
  const s=ready(),slot=createSlot('s6','rotation');slot.baseValue='2';s.slots.push(slot);s.nextSlot=7;s.inventory.push('s1');s.wheels[0].slots[0]=slot.id
  const sample=()=>{let i=0;return()=>i++%2?.99:0},base=acceptSpin(s,0,sample()).pending!;s.upgrades[UPGRADE.chocolateMuffin]=4
  const n=acceptSpin(s,0,sample()),travel=base.landings.reduce((total,l)=>total.plus(decimal(l.travel).div(360)),decimal(0))
  expect(n.pending!.rotations.value).toBe(amount(decimal(base.rotations.value).plus(travel.times(8))));expect(decodeSave(encodeSave(n)).pending).toEqual(n.pending)
 })
 it('preserves accepted Play15 and Slotcha6 inputs while adding muffin fields to schema22',()=>{
  const s=ready();s.upgrades[UPGRADE.spinningForSlots]=1;s.slotcha={...s.slotcha,accepted:4,settled:3,freeUsed:1,paidAttempts:3,lastSlotId:'s5',pending:generateRetainedSlotchaV6(4,1000,random,s.upgrades)}
  const accepted=acceptSpin(s,1000,random);accepted.pending!.calculationVersion=15;for(const landing of accepted.pending!.landings)delete landing.wheelBaseCriticalChance;delete accepted.pending!.feeds;delete accepted.pending!.muffins
  const wire=encodeSave(accepted),old={...wire,version:22,guide:{step:12,welcomeDismissed:true},rulesRevision:'rules-3',upgradeCatalog:[...V21_UPGRADE_IDS],upgrades:Object.fromEntries(V21_UPGRADE_IDS.map(id=>[id,wire.upgrades[id]])),upgradeSpending:Object.fromEntries(V21_UPGRADE_IDS.map(id=>[id,wire.upgradeSpending[id]]))}
  delete (old as {wheelcha?:unknown}).wheelcha;const n=decodeSave(old);expect(n.pending).toEqual(accepted.pending);expect(n.slotcha.pending).toEqual(s.slotcha.pending);expect(n.slotcha.paidAttempts).toBe(3);expect(n.slotcha.freeUsed).toBe(1)
 })
 it('keeps original progress and no muffins when a feed checkpoint fails, then awards exactly once on retry',async()=>{
  class Failing extends SaveRepository{fail=false;override async save(...args:Parameters<SaveRepository['save']>){if(this.fail)throw Error('Disk fixture');return super.save(...args)}}
  const repo=new Failing(new IDBFactory(),'failed-feed'),s=ready();await repo.save(s,null)
  const clock={mono:()=>0,wall:()=>1000},g=new GameController(repo,clock,random);await g.activate();repo.fail=true;await g.feed();expect(g.getSnapshot().mode).toBe('error');expect(g.getSnapshot().state!.prestige.feeds).toBe(0)
  repo.fail=false;const retry=new GameController(repo,clock,random);await retry.activate();await Promise.all([retry.feed(),retry.feed()]);const saved=retry.getSnapshot().state!;expect(saved.prestige.feeds).toBe(1);expect(saved.muffins).toBe(feedGain(s))
  const reopened=new GameController(repo,{mono:()=>0,wall:()=>100000},random);await reopened.activate();await reopened.tick();expect(reopened.getSnapshot().state!.muffins).toBe(saved.muffins);expect(reopened.getSnapshot().state!.prestige.feeds).toBe(1);expect(reopened.getSnapshot().state!.prestige.animation).toBe(null);repo.close()
 })
 it('has no offline passive earnings on reopen or wall-clock jumps',async()=>{
  const repo=new SaveRepository(new IDBFactory(),'no-offline-muffins'),s=ready();s.prestige.feeds=1000;await repo.save(s,null);let wall=1000000000
  const g=new GameController(repo,{mono:()=>0,wall:()=>wall},random);await g.activate();await g.tick();wall+=86400000;await g.tick();expect(g.getSnapshot().state!.muffins).toBe('0');expect(g.getSnapshot().state!.prestige.passiveMs).toBe(0);repo.close()
 })
 it('shows the public Slotcha countdown on its first render, without the idle-wheel flicker',()=>{
  vi.useFakeTimers();vi.setSystemTime(1000)
  try{const s=ready();s.upgrades[UPGRADE.spinningForSlots]=1;s.slotcha.freeUsed=1;s.slotcha.readyAt=61000;const view={state:s,mode:'active' as const,busy:false,message:'',saved:true,canRecover:false,showResult:false,feedback:null,diagnostics:[]};const html=renderToStaticMarkup(<Slotcha view={view} elapsed={()=>0} reduced={false} rollSlot={()=>{}} />);expect(html).toContain('slotcha-countdown');expect(html).toContain('1:00');expect(html).not.toContain('slotcha-wheel-stage')}finally{vi.useRealTimers()}
 })
 it('locks feeding animation settings until the first feed and follows the slower presentation boundaries',()=>{
  expect(()=>transact(ready(),{type:'feed-animation',enabled:false})).toThrow('first feed')
  expect(feedFrame(1000,1200,800)).toMatchObject({blackOpacity:.5,visible:false});expect(feedFrame(2000,1200,800)).toMatchObject({visible:true,image:'normal',size:800/3});expect(feedFrame(4000,1200,800).offsetY).toBe(0)
  expect(feedFrame(4250,1200,800).offsetY).toBeLessThan(0);expect(feedFrame(4500,1200,800).offsetY).toBeCloseTo(-800/12);expect(feedFrame(5000,1200,800).offsetY).toBe(0);expect(feedFrame(6000,1200,800)).toMatchObject({image:'normal',offsetY:0})
  expect(feedFrame(7000,1200,800)).toMatchObject({image:'mouth',scale:1});expect(feedFrame(8600,1200,800).size*feedFrame(8600,1200,800).scale).toBe(1200);expect(feedFrame(9000,1200,800)).toMatchObject({image:'pleased',imageOpacity:1});expect(feedFrame(10000,1200,800).scale).toBe(4.5);expect(feedFrame(11000,1200,800).scale).toBe(1);expect(feedFrame(13000,1200,800)).toMatchObject({blackOpacity:.5,imageOpacity:.5})
 })
 it('archives schema22 checkpoints atomically and retains actual payments for the repriced rating upgrades',async()=>{
  const s=ready();s.upgrades[UPGRADE.spinningForSlots]=1;s.upgrades[UPGRADE.highQuality]=3;s.upgradeSpending[UPGRADE.highQuality]={scraps:'9'}
  const wire=encodeSave(s),raw={...wire,version:22,rulesRevision:'rules-3',guide:{step:12,welcomeDismissed:true,seenQuestStep:12},upgradeCatalog:[...V21_UPGRADE_IDS],upgrades:Object.fromEntries(V21_UPGRADE_IDS.map(id=>[id,wire.upgrades[id]])),upgradeSpending:Object.fromEntries(V21_UPGRADE_IDS.map(id=>[id,wire.upgradeSpending[id]]))}
  delete (raw as {wheelcha?:unknown}).wheelcha
  const factory=new IDBFactory(),repo=new SaveRepository(factory,'muffin-migration');await repo.open();const db=await new Promise<IDBDatabase>(resolve=>{const q=factory.open('muffin-migration',1);q.onsuccess=()=>resolve(q.result)})
  await new Promise<void>((resolve,reject)=>{const tx=db.transaction('saves','readwrite');tx.objectStore('saves').put(raw,'current');tx.objectStore('saves').put(raw,'backup');tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error)})
  const loaded=await repo.load();expect(loaded).toMatchObject({kind:'ready',state:{version:freshState().version,guide:{step:13},upgrades:{[UPGRADE.highQuality]:3},upgradeSpending:{[UPGRADE.highQuality]:{scraps:'9'}}}})
  const archived=await new Promise(resolve=>{const q=db.transaction('saves').objectStore('saves').get('pre-muffin-monster-v23');q.onsuccess=()=>resolve(q.result)});expect(archived).toEqual({current:raw,backup:raw});expect(await repo.load()).toEqual(loaded);repo.close();db.close()
 })
})
