import {acceptSlotcha,settleSlotcha} from '../src/game/slotcha'
import {claimSlotcha} from '../src/game/slotchaChoice'
import {sourceRecords} from './fixtures/sourceRecords'
import {describe,it,expect,vi} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb'
import {freshState,transact,acceptSpin,settleSpin} from '../src/game/engine'
import {advanceGuide,equippedWheelsFilled} from '../src/game/guide'
import {activeWheels,createSlot,createWheel} from '../src/game/entities'
import {guideHint,guideNewNotice,guideDestinationUnlocked,GUIDE_DESTINATIONS,V18_GUIDE_DESTINATIONS} from '../src/game/guideHints'
import {UPGRADE} from '../src/content/upgradeIds'
import {GUIDE_MESSAGES,GUIDE_TITLES} from '../src/content/guide'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {SaveRepository} from '../src/persistence/repository'
import {RESET_INTENT,readResetIntent,finishProgressReset} from '../src/persistence/progressReset'
import {Quests} from '../src/ui/Quests'
import {GuideBadge} from '../src/ui/GuideBadge'
import {fullBuild} from './fixtures/build'
function ready(){const s=fullBuild();s.pies=s.lifetimePies='1000000';s.rotations=s.lifetimeRotations='100000';return transact(s,{type:'buy-global',upgradeId:UPGRADE.spinningForSlots,mode:1},()=>.3)}
function fill(s:ReturnType<typeof ready>){for(const wheel of activeWheels(s))for(let i=0;i<wheel.slots.length;i++)if(wheel.slots[i]===null){const slot=createSlot('s'+s.nextSlot++,wheel.id==='main'?'pie1':'add2');s.slots.push(slot);wheel.slots[i]=slot.id}return s}
async function storage(){const factory=new IDBFactory(),repo=new SaveRepository(factory,'quest-extension');await repo.open();const db=await new Promise<IDBDatabase>(resolve=>{const q=factory.open('quest-extension',1);q.onsuccess=()=>resolve(q.result)});const put=(key:string,value:unknown)=>new Promise<void>((resolve,reject)=>{const tx=db.transaction('saves','readwrite');tx.objectStore('saves').put(value,key);tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error)});const read=(key:string)=>new Promise<unknown>(resolve=>{const q=db.transaction('saves').objectStore('saves').get(key);q.onsuccess=()=>resolve(q.result)});return{factory,repo,db,put,read,close:()=>{repo.close();db.close()}}}
describe('post-Slotcha quest sequence',()=>{
 it('replaces the old terminal copy and renders each named quest',()=>{
  const s=ready();expect(s.guide.step).toBe(10);expect(GUIDE_TITLES[10]).toBe('Combo Game?');expect(GUIDE_MESSAGES[10]).toContain('small gift of 4 slots');expect(s.slotcha.giftGranted).toBe(true)
  for(const step of [10,11,12]){s.guide.step=step;const html=renderToStaticMarkup(<Quests state={s} action={()=>{}} />);expect(html).toContain(GUIDE_TITLES[step]);expect(html).not.toContain("Let's go gambling")}
  expect(GUIDE_MESSAGES[11]).toContain("If you're really unlucky, this quest also finishes at 22 slots rolled.");expect(GUIDE_MESSAGES[17]).toBe("Yeah, you're on your own now.")
 })
 it('waits for Combo Gamer, then both complete equipped wheels and the automation purchase',()=>{
  let s=ready();expect(advanceGuide(s).guide.step).toBe(10)
  s=transact(s,{type:'buy-global',upgradeId:UPGRADE.comboGamer,mode:1});expect(s.guide.step).toBe(11)
  s=fill(s);expect(equippedWheelsFilled(s)).toBe(true);expect(advanceGuide(s).guide.step).toBe(11)
  s=transact(s,{type:'buy-global',upgradeId:UPGRADE.infiniteEnergyGlitch,mode:1});expect(s.guide.step).toBe(12);expect(s.automatic).toBe(false)
  s=transact(s,{type:'remove-slot',wheelId:'main',position:0});expect(s.guide.step).toBe(12)
  expect(GUIDE_DESTINATIONS.filter(t=>guideHint(s,t))).toEqual(['screen:Play'])
 })
 it('finishes on the 22nd claimed roll without full wheels or automation, including after reload',()=>{
  let s=transact(ready(),{type:'buy-global',upgradeId:UPGRADE.comboGamer,mode:1});s.rotations=s.lifetimeRotations='1000000000000'
  s.slotcha={...s.slotcha,accepted:21,settled:21,freeUsed:1,paidAttempts:20,lastSlotId:s.inventory[0]}
  expect(equippedWheelsFilled(s)).toBe(false);expect(s.upgrades[UPGRADE.infiniteEnergyGlitch]).toBe(0);expect(advanceGuide(s).guide.step).toBe(11)
  s=acceptSlotcha(s,1000,()=>.3);expect(advanceGuide(s).guide.step).toBe(11)
  s=settleSlotcha(decodeSave(encodeSave(s)),16000);expect(s.guide.step).toBe(11)
  s=claimSlotcha(s,17000);expect(s.guide.step).toBe(12);expect(s.slotcha.settled).toBe(22);expect(decodeSave(encodeSave(s)).guide.step).toBe(12)
 })
 it('does not finish with automation alone, and ignores inactive wheels and unused wheel mounts',()=>{
  let s=transact(ready(),{type:'buy-global',upgradeId:UPGRADE.comboGamer,mode:1});s=transact(s,{type:'buy-global',upgradeId:UPGRADE.infiniteEnergyGlitch,mode:1});expect(s.guide.step).toBe(11)
  s.wheels.push(createWheel('inactive','add-frame'));s.upgrades[UPGRADE.additionalWheelSlot]=1
  expect(advanceGuide(fill(s)).guide.step).toBe(12)
 })
 it('preserves an accepted outcome when completing a quest during the spin',()=>{
  let s=acceptSpin(ready(),1000,()=>.3);const accepted=structuredClone(s.pending)
  s=transact(s,{type:'buy-global',upgradeId:UPGRADE.comboGamer,mode:1});expect(s.guide.step).toBe(11);expect(s.pending).toEqual(accepted)
  expect(decodeSave(encodeSave(s)).pending).toEqual(accepted)
 })
})
describe('essential green and optional red notices',()=>{
 it('uses Play until Combo Gamer becomes visible, then highlights only its purchase route',()=>{
  const s=ready();s.lifetimePies='20000';expect(guideHint(s,'screen:Play')).toBe(true);expect(guideHint(s,'upgrade:001007')).toBe(false)
  s.lifetimePies='20001';expect(guideHint(s,'screen:Play')).toBe(false);expect(guideHint(s,'upgrade:001007')).toBe(true);expect(guideNewNotice(s,'upgrade:001007')).toBe(false)
  expect(guideHint(s,'screen:Glossary')).toBe(false);expect(guideNewNotice(s,'screen:Glossary')).toBe(true)
 })
 it('highlights the missing completion goals and drops their green routes as each is satisfied',()=>{
  let s=transact(ready(),{type:'buy-global',upgradeId:UPGRADE.comboGamer,mode:1})
  expect(guideHint(s,'Build:slot')).toBe(true);expect(guideHint(s,'upgrade:001006')).toBe(true)
  s=transact(s,{type:'buy-global',upgradeId:UPGRADE.infiniteEnergyGlitch,mode:1});expect(guideHint(s,'upgrade:001006')).toBe(false);expect(guideHint(s,'Build:slot')).toBe(true)
 })
 it('keeps optional unlocks red until acknowledged without purchasing and respects both independent settings',()=>{
  let s=ready();expect(guideHint(s,'upgrade:000001')).toBe(false);expect(guideNewNotice(s,'upgrade:000001')).toBe(true)
  s=transact(s,{type:'seen-upgrade',upgradeId:UPGRADE.scrumptiousPies});expect(guideNewNotice(s,'upgrade:000001')).toBe(false);expect(s.upgrades[UPGRADE.scrumptiousPies]).toBe(0)
  s=transact(s,{type:'hide-quest-highlights',enabled:true});expect(guideHint(s,'upgrade:001007')).toBe(false);expect(guideNewNotice(s,'screen:Glossary')).toBe(true)
  s=transact(s,{type:'notifications',enabled:false});expect(guideNewNotice(s,'screen:Glossary')).toBe(false)
  s=transact(s,{type:'hide-quest-highlights',enabled:false});expect(guideHint(s,'upgrade:001007')).toBe(true)
 })
 it('retains ancestor red notices for new glossary sections even when the category was visited earlier',()=>{
  let s=ready();s.guide.seenTargets=V18_GUIDE_DESTINATIONS.filter(t=>guideDestinationUnlocked(s,t))
  expect(guideNewNotice(s,'glossary:calculations')).toBe(true)
  s=transact(s,{type:'seen-guide',targets:['glossary:calculations']});expect(guideNewNotice(s,'glossary:calculations')).toBe(false)
  s=transact(s,{type:'buy-global',upgradeId:UPGRADE.comboGamer,mode:1});expect(guideNewNotice(s,'glossary:calculations')).toBe(true);expect(guideNewNotice(s,'screen:Glossary')).toBe(true)
  s=transact(s,{type:'seen-guide',targets:['glossary:calculations']});expect(guideNewNotice(s,'glossary:calculations')).toBe(false)
  expect(decodeSave(encodeSave(s)).guide.seenTargets).toContain('glossary:calculations:combo')
 })
 it('clears only its context, preserves required green hints, and never renders duplicate owned-item red dots',()=>{
  let s=ready();s.guide.step=4;s.notifications.inventorySlots=['s5']
  s=transact(s,{type:'clear-notifications',context:'Inventory'});expect(guideNewNotice(s,'screen:Inventory')).toBe(false);expect(guideHint(s,'screen:Inventory')).toBe(true);expect(s.notifications.inventorySlots).toEqual([])
  const html=renderToStaticMarkup(<GuideBadge state={s} target="screen:Glossary" hasItemNotice />);expect(html).toBe('')
 })
})
describe('preserving schema18 quest transition',()=>{
 it('archives current/backup atomically, rolls back failures, retries once and settles accepted spins once',async()=>{
  const accepted=acceptSpin(ready(),1000,()=>.3);accepted.pending!.calculationVersion=12;for(const landing of accepted.pending!.landings)delete landing.wheelBaseCriticalChance;delete accepted.pending!.feeds;delete accepted.pending!.muffins;delete accepted.pending!.scraps;const raw={...sourceRecords(encodeSave(accepted)),version:18};raw.guide.seenQuestStep=10
  const x=await storage();try{
   await x.put('current',raw);await x.put('backup',raw)
   const put=IDBObjectStore.prototype.put,fault=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value,key){if(key==='backup')throw Error('quest migration fixture');return put.call(this,value,key)})
   try{await expect(x.repo.load()).rejects.toThrow('quest migration fixture')}finally{fault.mockRestore()}
   expect(await x.read('current')).toEqual(raw);expect(await x.read('pre-guide-extension-v19')).toBeUndefined()
   const result=await x.repo.load();if(result.kind!=='ready'||!result.state)throw Error('Missing state')
   expect(result.state.version).toBe(freshState().version);expect(result.state.revision).toBe(accepted.revision+11);expect(result.state.pending).toEqual(accepted.pending);expect(result.state.guide.seenQuestStep).toBeUndefined()
   expect(result.state.pies).toBe(accepted.pies);expect(result.state.upgradeSpending).toEqual(accepted.upgradeSpending);expect(await x.read('pre-guide-extension-v19')).toEqual({current:raw,backup:raw});expect(await x.repo.load()).toEqual(result)
   const done=settleSpin(result.state,4000);await x.repo.save(done,result.state.revision);const loaded=await x.repo.load();if(loaded.kind!=='ready'||!loaded.state)throw Error('Missing settled state');expect(settleSpin(loaded.state,99999).pies).toBe(done.pies)
   await x.put('current','broken');const recovery=await x.repo.load();expect(recovery.kind).toBe('recovery');await x.repo.recover();const restored=await x.repo.load();expect(restored.kind).toBe('ready')
  }finally{x.close()}
 })
 it('uses already-owned upgrades for the new quests while refusing unsupported source metadata/newer backups',async()=>{
  let s=transact(ready(),{type:'buy-global',upgradeId:UPGRADE.comboGamer,mode:1});s=transact(fill(s),{type:'buy-global',upgradeId:UPGRADE.infiniteEnergyGlitch,mode:1})
  const raw={...sourceRecords(encodeSave(s)),version:18,guide:{...s.guide,step:10,seenQuestStep:10,seenUpgrades:Object.fromEntries(Object.entries(s.guide.seenUpgrades??{}).map(([id,step])=>[id,Math.min(step!,10)]))}}
  expect(decodeSave(raw).guide.step).toBe(12);expect(decodeSave(encodeSave(decodeSave(raw))).guide.step).toBe(12)
  expect(()=>decodeSave({...raw,guide:{...raw.guide,step:11}})).toThrow('guide');expect(()=>decodeSave({...raw,guide:{...raw.guide,seenTargets:['screen:Leaderboards']}})).toThrow()
  const x=await storage();try{await x.put('current',raw);await x.put('backup',{...raw,version:freshState().version+1});expect((await x.repo.load()).kind).toBe('blocked');expect(await x.read('current')).toEqual(raw)}finally{x.close()}
 })
 it('finishes a previously confirmed reset using its original revision across the preserving update',async()=>{
  const x=await storage(),old={...sourceRecords(encodeSave(freshState(1000))),version:18},fresh={...sourceRecords(encodeSave({...freshState(2000),revision:1})),version:18}
  const receipt={version:1 as const,input:{accountId:null,id:'00000000-0000-4000-8000-000000000001',answer:'3141592653'},revision:0,fresh}
  try{await x.put('current',old);await x.put(RESET_INTENT,receipt);const intent=await readResetIntent(x.factory,'quest-extension');expect(intent).toEqual(receipt);await finishProgressReset(x.factory,intent!,3000,'quest-extension');const loaded=await x.repo.load();expect(loaded).toMatchObject({kind:'ready',state:{version:freshState().version,pies:'0',guide:{step:0}}});expect(await x.read(RESET_INTENT)).toBeUndefined()}finally{x.close()}
 })
})
