import {settleAndClaim} from './slotchaHelpers'
import {CATALOG,validateCatalog} from '../src/content/validation'
import {formatPlaytime} from '../src/presentation/playtime'
import {describe,it,expect,vi} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb'
import {freshState,transact,acceptSpin,settleSpin} from '../src/game/engine'
import {advanceGuide,screenUnlocked,wheelCategoryUnlocked,upgradeVisible} from '../src/game/guide'
import {UPGRADE} from '../src/content/upgradeIds'
import {UPGRADES} from '../src/content/upgrades'
import {slotValue} from '../src/game/trace'
import {acceptSlotcha } from '../src/game/slotcha'
import {slotchaPrice} from '../src/game/slotchaPricing'
import {scrapUnlocked} from '../src/game/scrapping'
import {spinEditProblem} from '../src/game/actionRules'
import {projectPlaytime} from '../src/game/playtime'
import {GameController} from '../src/runtime/controller'
import {SaveRepository} from '../src/persistence/repository'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {Shop} from '../src/ui/Shop'
import {Stats} from '../src/ui/Stats'
import {ItemTabs} from '../src/ui/ItemTabs'
import {WELCOME_TEXT,GUIDE_MESSAGES} from '../src/content/guide'
import v11 from './fixtures/v11.json'
const old={...v11.fresh,version:12,scraps:['0',0],lifetimeScraps:['0',0]}
const funded=()=>{const s=freshState(1000);s.pies=s.lifetimePies='100000';s.rotations=s.lifetimeRotations='100000';s.guide={step:10,welcomeDismissed:true};return s}
const spin=(s:ReturnType<typeof freshState>)=>settleSpin(acceptSpin(s,1000,()=>.3),3000)

describe('approved opening guide',()=>{
 it('starts with Play and Settings and advances each sticky concurrent-balance/action milestone in order',()=>{
  let s=freshState(1000)
  for(const name of ['Upgrades','Inventory','Glossary','Stats','Build','Slotcha'] as const)expect(screenUnlocked(s,name)).toBe(false)
  expect(screenUnlocked(s,'Settings')).toBe(true);expect(screenUnlocked(s,'Play')).toBe(true);expect(s.guide.welcomeDismissed).toBe(false)
  s=spin(s);expect(s.guide.step).toBe(1);s=spin(s);expect(s.pies).toBe('6');expect(s.guide.step).toBe(2)
  expect(UPGRADES.filter(u=>upgradeVisible(s,u)&&(!u.requires||s.upgrades[u.requires]>0)).map(u=>u.id)).toEqual([UPGRADE.tastyPies])
  s=transact(s,{type:'buy-global',upgradeId:UPGRADE.tastyPies,mode:1});expect(s.guide.step).toBe(3)
  while(s.guide.step===3)s=spin(s)
  expect(s.guide.step).toBe(4);expect(screenUnlocked(s,'Inventory')).toBe(true);expect(screenUnlocked(s,'Stats')).toBe(true);expect(wheelCategoryUnlocked(s)).toBe(false)
  s=transact(s,{type:'upgrade-slot',slotId:'s5'});expect(s.guide.step).toBe(5)
  while(s.guide.step===5)s=spin(s)
  expect(s.guide.step).toBe(6);expect(wheelCategoryUnlocked(s)).toBe(true)
  expect(UPGRADES.filter(u=>u.category==='Wheels'&&upgradeVisible(s,u)&&(!u.requires||s.upgrades[u.requires]>0)).map(u=>u.id)).toEqual([UPGRADE.anotherOne])
  const before=Number(s.pies);s=transact(s,{type:'buy-global',upgradeId:UPGRADE.anotherOne,mode:1});expect(Number(s.pies)).toBe(before-100);expect(s.guide.step).toBe(6)
  while(Number(s.pies)<150)s=spin(s)
  s=transact(s,{type:'buy-global',upgradeId:UPGRADE.multipliers,mode:1});expect(s.guide.step).toBe(7)
  expect(screenUnlocked(s,'Build')).toBe(true);expect(screenUnlocked(s,'Settings')).toBe(true)
  s=transact(s,{type:'add-wheel',wheelId:'add'});expect(s.guide.step).toBe(7);s=transact(s,{type:'add-wheel',wheelId:'multiply'});expect(s.guide.step).toBe(8);expect(screenUnlocked(s,'Settings')).toBe(true)
  s.pies=s.lifetimePies='10000';s=advanceGuide(s);expect(s.guide.step).toBe(9)
  s=transact(s,{type:'buy-global',upgradeId:UPGRADE.spinningForSlots,mode:1},()=>.3);expect(s.guide.step).toBe(10);expect(s.pies).toBe('0')
  expect(GUIDE_MESSAGES[s.guide.step]).toContain("let's unlock combos.");expect(decodeSave(encodeSave(s))).toEqual({...s,last:null})
 })
 it('does not use lifetime pies or undo milestones after spending; welcome dismissal persists',()=>{
  const s=freshState();s.settled=s.accepted=1;s.lifetimePies='10000';s.guide.step=3
  expect(advanceGuide(s).guide.step).toBe(3);s.pies='25';const reached=advanceGuide(s);expect(reached.guide.step).toBe(4)
  reached.pies='0';expect(advanceGuide(reached).guide.step).toBe(4)
  const dismissed=transact(reached,{type:'dismiss-welcome'});expect(decodeSave(encodeSave(dismissed)).guide.welcomeDismissed).toBe(true)
  expect(WELCOME_TEXT).toContain('Welcome to Spinner Incremental !!')
 })
 it('supports optional visibility and matches the introductory category controls',()=>{
  const s=freshState();s.guide.step=2;s.pies=s.lifetimePies='1000'
  const html=renderToStaticMarkup(<Shop state={s} disabled={false} action={()=>{}} openInventory={()=>{}} />)
  expect(html).toContain('Tasty Pies');expect(html).not.toContain('Scrumptious Pies');expect(html).not.toContain('>Wheels</button>')
  expect(upgradeVisible(s,{...UPGRADES[0],visibility:undefined})).toBe(true)
  expect(()=>validateCatalog({...CATALOG,upgrades:UPGRADES.map(u=>({...u,visibility:{minGuideStep:18}}))})).toThrow('visibility')
  const tabs=renderToStaticMarkup(<ItemTabs state={s} context="Inventory" kind="slot" select={()=>{}} />);expect(tabs).not.toContain('Wheels')
  expect(()=>transact(s,{type:'buy-global',upgradeId:UPGRADE.anotherOne,mode:1})).toThrow('not unlocked')
 })
 it('gates slot scrapping on Slotcha and leaves wheel scrapping unavailable',()=>{
  let s=funded();expect(scrapUnlocked(s,'slot')).toBe(false);expect(()=>transact(s,{type:'scrap',kind:'slot',id:'s5'})).toThrow('Unlock Slotcha')
  s=transact(s,{type:'buy-global',upgradeId:UPGRADE.spinningForSlots,mode:1},()=>.3);expect(scrapUnlocked(s,'slot')).toBe(true)
  expect(transact(s,{type:'scrap',kind:'slot',id:'s5'}).slots.some(slot=>slot.id==='s5')).toBe(false);expect(scrapUnlocked(s,'wheel')).toBe(false)
 })
})

describe('upgrades during accepted Play',()=>{
 it('allows active slot/wheel/global purchases while preserving accepted values, criticals and duration',()=>{
  let s=acceptSpin(funded(),0,()=>.3);const accepted=structuredClone(s.pending)
  s=transact(s,{type:'upgrade-slot',slotId:'s2'});s=transact(s,{type:'upgrade-wheel',wheelId:'main'});s=transact(s,{type:'buy-global',upgradeId:UPGRADE.tastyPies,mode:1});s=transact(s,{type:'buy-global',upgradeId:UPGRADE.fasterWheels,mode:1})
  expect(s.pending).toEqual(accepted);expect(s.pending!.pies.value).toBe('3');expect(s.pending!.durationMs).toBe(3000)
  s=settleSpin(s,3000);expect(s.last!.pies.value).toBe('3');const next=acceptSpin(s,3001,()=>.3);expect(next.pending!.durationMs).toBe(2850);expect(next.pending!.pies.value).not.toBe('3')
  expect(decodeSave(encodeSave(next)).pending).toEqual(next.pending)
 })
 it('grants inactive wheels empty, allows slot upgrades, and blocks active placement/loadout changes',()=>{
  let s=acceptSpin(funded(),0,()=>.3);s=transact(s,{type:'buy-global',upgradeId:UPGRADE.anotherOne,mode:1})
  expect(s.wheels.some(w=>w.id==='add')).toBe(true)
  expect(()=>transact(s,{type:'swap',wheelId:'main',position:0,inventorySlotId:'s5'})).toThrow('Finish the spin')
  expect(()=>transact(s,{type:'remove-slot',wheelId:'main',position:0})).toThrow('Finish the spin')
  expect(()=>transact(s,{type:'add-wheel',wheelId:'add'})).toThrow('Finish the spin')
  expect(s.wheels.find(w=>w.id==='add')!.slots.every(id=>id===null)).toBe(true);expect(s.inventory).toContain('s6')
  expect(()=>transact(s,{type:'swap',wheelId:'add',position:0,inventorySlotId:'s6'})).toThrow('Equip this wheel')
  const upgraded=transact(s,{type:'upgrade-slot',slotId:'s6'});expect(upgraded.pending).toEqual(s.pending)
  expect(spinEditProblem(s,{type:'upgrade-slot',slotId:'s2'})).toBeNull()
 })
 it('gives the newly unlocked multiplier an immutable base 1.5 and current intrinsic value 1.515',()=>{
  let s=funded();s=transact(s,{type:'buy-global',upgradeId:UPGRADE.anotherOne,mode:1});s=transact(s,{type:'buy-global',upgradeId:UPGRADE.multipliers,mode:1})
  expect(s.slots.find(x=>x.id==='s7')!.baseValue).toBe('1.5');expect(slotValue(s,'s7')).toBe('1.515')
 })
})

describe('first-free and current Slotcha pricing',()=>{
 it('quotes Free, 1000, 1100, 1304, 1620 and debits each accepted roll exactly once',()=>{
  let s=funded();s.upgrades[UPGRADE.spinningForSlots]=1
  expect([0,1,2,3,4].map(n=>slotchaPrice(n))).toEqual([{free:true},{rotations:'1000'},{rotations:'1100'},{rotations:'1304'},{rotations:'1620'}])
  for(const paid of ['0','1000','1100','1304']){const before=Number(s.rotations),accepted=acceptSlotcha(s,Math.max(1000,s.slotcha.readyAt),()=>.3);expect(Number(accepted.rotations)).toBe(before-Number(paid));expect(accepted.slotcha.pending).toMatchObject({version:8,paidRotations:paid});expect(()=>acceptSlotcha(accepted,1000,()=>.3)).toThrow('already running');s=settleAndClaim(decodeSave(encodeSave(accepted)),16000)}
  expect(s.slotcha.accepted).toBe(4);expect(s.slotcha.settled).toBe(4);expect(s.lifetimeRotations).toBe('100000')
 })
 it('rejects unaffordable rolls before randomness and protects invalid/future accepted receipts',()=>{
  let s=funded();s.upgrades[UPGRADE.spinningForSlots]=1;s=settleAndClaim(acceptSlotcha(s,0,()=>.3),16000);s.rotations='999'
  const random=vi.fn(()=>.3);expect(()=>acceptSlotcha(s,s.slotcha.readyAt,random)).toThrow('cannot afford');expect(random).not.toHaveBeenCalled()
  s.rotations='1000';const wire=encodeSave(acceptSlotcha(s,s.slotcha.readyAt,()=>.3));expect(wire.slotcha.pending).toMatchObject({v:8,z:['1',3]})
  const bad=structuredClone(wire);bad.slotcha.pending!.z=['1.1',3];expect(()=>decodeSave(bad)).toThrow('payment')
  for(const h of [undefined,0,999]){const invalid=structuredClone(wire);invalid.slotcha.pending!.h=h;expect(()=>decodeSave(invalid)).toThrow('landing hold')}
  Object.assign(wire.slotcha.pending!,{v:9});expect(()=>decodeSave(wire)).toThrow('newer version')
 })
})

async function record(f:IDBFactory,key:string,value?:unknown){const db=await new Promise<IDBDatabase>(resolve=>{const r=f.open('guide-reset',1);r.onsuccess=()=>resolve(r.result)});try{return await new Promise<unknown>((resolve,reject)=>{const tx=db.transaction('saves',value===undefined?'readonly':'readwrite'),store=tx.objectStore('saves'),r=value===undefined?store.get(key):store.put(value,key);tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error)})}finally{db.close()}}
describe('explicit fresh baseline reset',()=>{
 it('archives old checkpoints and starts once with zero progress, guide and real first-start time',async()=>{
  const f=new IDBFactory(),repo=new SaveRepository(f,'guide-reset',undefined,()=>5000);await repo.open();await record(f,'current',old);await record(f,'backup',old)
  try{expect(await repo.load()).toEqual({kind:'ready',state:freshState(5000)});expect(await record(f,'pre-guide-reset-v13')).toEqual({current:old,backup:old});const once=await record(f,'current');await repo.load();expect(await record(f,'current')).toEqual(once)}finally{repo.close()}
 })
 it('does not overwrite current/newer backups or future interpretations during reset',async()=>{
  for(const backup of [encodeSave(freshState()),{...encodeSave(freshState()),version:14},{...old,encoding:2},{...old,version:8,pending:{calculationVersion:99}},{...old,slotcha:{...old.slotcha,pending:{v:5}}}]){const f=new IDBFactory(),repo=new SaveRepository(f,'guide-reset');await repo.open();await record(f,'current',old);await record(f,'backup',backup);try{expect((await repo.load()).kind).toBe('blocked');expect(await record(f,'current')).toEqual(old);expect(await record(f,'backup')).toEqual(backup)}finally{repo.close()}}
 })
 it('rolls back both checkpoint replacements and archive on failure',async()=>{
  const f=new IDBFactory(),repo=new SaveRepository(f,'guide-reset');await repo.open();await record(f,'current',old);await record(f,'backup',old)
  const put=IDBObjectStore.prototype.put,fault=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value,key){if(key==='backup')throw Error('Reset write fixture');return put.call(this,value,key)})
  try{await expect(repo.load()).rejects.toThrow('Reset write fixture')}finally{fault.mockRestore();repo.close()}
  expect(await record(f,'current')).toEqual(old);expect(await record(f,'backup')).toEqual(old);expect(await record(f,'pre-guide-reset-v13')).toBeUndefined()
 })
})

describe('saved active and total playtime',()=>{
 it('keeps offline/rollback time separate from loaded time and rejects malformed counters',()=>{
  expect(formatPlaytime(90061000)).toBe('1d 1h 1m 1s')
  expect(projectPlaytime({startedAt:1000,activeMs:2000,totalMs:3000},1000,10000)).toEqual({startedAt:1000,activeMs:3000,totalMs:9000})
  expect(projectPlaytime({startedAt:1000,activeMs:2000,totalMs:9000},1000,500)).toEqual({startedAt:1000,activeMs:3000,totalMs:9000})
  const s=encodeSave(freshState());s.playtime.activeMs=1;expect(()=>decodeSave(s)).toThrow('playtime')
 })
 it('checkpoints idle loaded time, counts release once and resumes without active offline credit',async()=>{
  const f=new IDBFactory(),repo=new SaveRepository(f,'time-test');let mono=0,wall=1000
  const game=new GameController(repo,{mono:()=>mono,wall:()=>wall},()=>.3);await game.activate()
  mono=15000;wall=16000;await game.tick();expect(game.getSnapshot().state!.playtime).toEqual({startedAt:1000,activeMs:15000,totalMs:15000})
  mono=17000;wall=18000;await game.release();expect(game.getSnapshot().state!.playtime.activeMs).toBe(17000);await game.release();expect(game.getSnapshot().state!.playtime.activeMs).toBe(17000)
  mono=100000;wall=101000;await game.activate();expect(game.getPlaytime()).toEqual({startedAt:1000,activeMs:17000,totalMs:100000})
  mono=101000;wall=102000;await game.action({type:'dismiss-welcome'});expect(game.getSnapshot().state!.playtime).toEqual({startedAt:1000,activeMs:18000,totalMs:101000})
  expect(renderToStaticMarkup(<Stats state={game.getSnapshot().state!} getPlaytime={game.getPlaytime} />)).toContain('Active Playtime');await game.release();repo.close()
 })
 it('does not credit standby tabs and preserves funding/economy during time saves',async()=>{
  const f=new IDBFactory(),r=new SaveRepository(f,'time-standby');let now=1000;const g=new GameController(r,{mono:()=>now,wall:()=>now},()=>.3);await g.activate();const before=encodeSave(g.getSnapshot().state!);await g.release();now=100000;await g.tick();expect(g.getPlaytime()!.activeMs).toBe(0);const after=encodeSave(g.getSnapshot().state!);expect(after.pies).toEqual(before.pies);expect(after.upgradeSpending).toEqual(before.upgradeSpending);r.close()
 })
})
