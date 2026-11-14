import {describe,it,expect,vi,afterEach} from 'vitest'
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb'
import {renderToStaticMarkup} from 'react-dom/server'
import {UPGRADE} from '../src/content/upgradeIds'
import {freshState,transact,acceptSpin} from '../src/game/engine'
import {activeWheels,createWheel} from '../src/game/entities'
import {autoBuy,feedProgress} from '../src/game/feed'
import {decodeSave,encodeSave} from '../src/persistence/codec'
import type {StoredState} from '../src/persistence/codec'
import {SaveRepository} from '../src/persistence/repository'
import {readStore,writeStore} from './fixtures/indexedDatabase'
import {Inventory} from '../src/ui/Inventory'
import {BuildEditor} from '../src/ui/BuildEditor'
import {SlotList} from '../src/ui/SlotList'
import {UiSessionContext,createUiSession} from '../src/ui/uiSession'
import {defaultFilters} from '../src/ui/itemFilters'
import {planBuildDrop} from '../src/ui/buildDrop'
import {watchRowPurchases} from '../src/ui/rowPurchaseVisibility'

afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals()})
function ready(){const s=freshState();s.guide.step=17;s.upgrades[UPGRADE.anotherOne]=1;s.upgrades[UPGRADE.multipliers]=1;s.upgrades[UPGRADE.additionalWheelSlot]=1;s.pies=s.lifetimePies=s.rotations=s.lifetimeRotations='1e+30';s.wheels.push(createWheel('extra','add-frame'),createWheel('spare','pie-frame'));return s}
describe('collection GUI and stable wheel positions',()=>{
 it('mounts a support into the exact empty unlocked position and preserves holes through accepted spins and saving',()=>{
  const s=ready(),plan=planBuildDrop(s,{kind:'wheel',id:'extra'},{kind:'empty',position:3}),next=transact(s,plan.action!)
  expect(plan).toEqual({problem:null,action:{type:'add-wheel',wheelId:'extra',position:2}})
  expect(next.loadout.supportWheelIds).toEqual([null,null,'extra']);expect(activeWheels(next).map(w=>w.id)).toEqual(['main','extra'])
  const pending=acceptSpin(next,1000,()=>.3);expect(pending.pending!.landings.map(l=>l.wheelId)).toEqual(['main','extra'])
  expect(decodeSave(encodeSave(pending))).toEqual(pending)
  expect(planBuildDrop(next,{kind:'wheel',id:'spare'},{kind:'empty',position:1}).problem).toContain('support')
  expect(planBuildDrop(s,{kind:'wheel',id:'extra'},{kind:'empty',position:4}).problem).toContain('unlocked')
 })
 it('fills the first vacant support by default and removes it without shifting later positions',()=>{
  let s=transact(ready(),{type:'add-wheel',wheelId:'extra',position:2})
  s.wheels.push(createWheel('other','add-frame'));s=transact(s,{type:'add-wheel',wheelId:'other'})
  expect(s.loadout.supportWheelIds).toEqual(['other',null,'extra'])
  s=transact(s,{type:'remove-wheel',wheelId:'other'});expect(s.loadout.supportWheelIds).toEqual([null,null,'extra'])
  s=transact(s,{type:'reorder',wheelId:'extra',direction:-1});expect(s.loadout.supportWheelIds).toEqual([null,'extra',null])
  expect(decodeSave(encodeSave(s))).toEqual(s)
 })
 it('keeps automation flags tied to physical positions across empty supports',()=>{
  let s=transact(ready(),{type:'add-wheel',wheelId:'extra',position:2})
  s.slots[4].definitionId='add2';s.slots[4].baseValue='2';s=transact(s,{type:'swap',wheelId:'extra',position:0,inventorySlotId:'s5'})
  s.prestige.feeds=10;s.prestige.automation.levels[1]=true;expect(autoBuy(s,1000,()=>.3)).toBe(s)
  s.prestige.automation.levels[3]=true;const next=autoBuy(s,2000,()=>.3)
  expect(next.slots.find(slot=>slot.id==='s5')!.level).toBe(100);expect(next.slots[0].level).toBe(1)
 })
 it('requires confirmation for the current mounted slots, allows opt-out and retains the setting through feeding',()=>{
  const s=ready(),swap={type:'swap-wheel' as const,activeWheelId:'main',selectedWheelId:'spare'},before=structuredClone(s)
  expect(()=>transact(s,swap)).toThrow('This will unequip all current slots')
  expect(()=>transact(s,{...swap,confirmedSlots:['s1',null,null,null]})).toThrow('Confirm')
  const next=transact(s,{...swap,confirmedSlots:[...s.wheels[0].slots]});expect(next.inventory).toEqual(['s5','s1','s2','s3','s4']);expect(s).toEqual(before)
  const optedOut=transact(s,{type:'confirm-wheel-replacement',enabled:false});expect(transact(optedOut,swap).loadout.mainWheelId).toBe('spare')
  expect(decodeSave(encodeSave(optedOut)).confirmWheelReplacement).toBe(false)
  optedOut.prestige.feeds=1;optedOut.prestige.earned={pies:'1e+30',rotations:'1e+30',scraps:'1e+30',muffins:'0'}
  expect(feedProgress(optedOut,1000,()=>.3).confirmWheelReplacement).toBe(false)
 })
 it('migrates schema26 exactly once with original archives, pending outcomes and failed writes preserved',async()=>{
  const s=acceptSpin(ready(),1000,()=>.3),raw=encodeSave(s) as unknown as Record<string,unknown>;raw.version=26;delete raw.wheelcha;if(s.pending){s.pending.calculationVersion=18;for(const l of s.pending.landings)delete l.wheelBaseCriticalChance;const p=raw.pending as {v:number;l:{x?:number}[]};p.v=18;for(const l of p.l)delete l.x;}delete raw.confirmWheelReplacement
  const factory=new IDBFactory(),name='wheel-position-migration',repo=new SaveRepository(factory,name)
  await repo.open();await writeStore(factory,name,'current',raw);await writeStore(factory,name,'backup',raw)
  const original=IDBObjectStore.prototype.put,fail=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value,key){if(key==='backup')throw Error('Fixture failed write');return original.call(this,value,key)})
  try{await expect(repo.load()).rejects.toThrow('Fixture failed write')}finally{fail.mockRestore()}
  expect((await readStore(factory,name)).current).toEqual(raw)
  try{const loaded=await repo.load();expect(loaded).toMatchObject({kind:'ready',state:{version:32,revision:s.revision+6,confirmWheelReplacement:true,pending:s.pending}});expect((await readStore(factory,name))['pre-wheel-positions-v27']).toEqual({current:raw,backup:raw});expect(await repo.load()).toEqual(loaded)}finally{repo.close()}
 })
 it('rejects holes in older wire formats, invalid current positions and malformed preferences instead of repairing them',()=>{
  const s=transact(ready(),{type:'add-wheel',wheelId:'extra',position:2}),wire=encodeSave(s)
  expect(()=>decodeSave({...wire,version:26})).toThrow()
  expect(()=>decodeSave({...wire,confirmWheelReplacement:undefined})).toThrow()
  const broken=structuredClone(wire);delete broken.loadout.supportWheelIds[1];expect(()=>decodeSave(broken)).toThrow()
  const locked=structuredClone(wire);locked.loadout.supportWheelIds.push('spare');expect(()=>decodeSave(locked)).toThrow()
  expect(()=>decodeSave({...wire,version:33})).toThrow('newer')
  expect((wire as StoredState).version).toBe(32)
 })
 it('hides Inventory details when no owned item is selected and provides two purchase controls for every row',()=>{
  const s=ready();s.upgrades[UPGRADE.spinningForSlots]=1
  const render=(id:string)=>renderToStaticMarkup(<Inventory state={s} disabled={false} action={()=>{}} select={()=>{}} selection={{kind:'slot',id}}/>)
  const empty=render('');expect(empty).toContain('split-screen no-selection');expect(empty).not.toContain('inventory-detail-body');expect(empty).toContain('Scrap Filtered')
  expect(empty.match(/aria-label="Upgrade once:/g)).toHaveLength(s.slots.length);expect(empty.match(/aria-label="Upgrade max:/g)).toHaveLength(s.slots.length)
  expect(render('s1')).toContain('inventory-detail-body');expect(render('missing')).not.toContain('inventory-detail-body')
 })
 it('remembers collapsed filters without changing their active values and exposes a single four-button primary row',()=>{
  const s=ready(),session=createUiSession({'Inventory:slot':{...defaultFilters(),expanded:false,color:'brown'}})
  const html=renderToStaticMarkup(<UiSessionContext.Provider value={session}><SlotList state={s} selectedId={null} onSelect={()=>{}}/></UiSessionContext.Provider>)
  expect(html).toContain('collection-toolbar collapsed');expect(html).toContain('aria-expanded="false"');expect(html).toContain('>Expand</button>');expect(html).not.toContain('color-filters')
  expect(html.match(/<div class="list-primary">(.*?)<\/div>/)?.[1].match(/<button/g)).toHaveLength(4)
  expect(session.read('Inventory:slot')?.color).toBe('brown')
 })
 it('renders empty unlocked positions in the Wheels workbench',()=>{
  const s=ready(),session=createUiSession({build:{kind:'wheel',wheelId:'',buildPosition:3,position:null,inventoryId:'s5',ownedWheelId:'extra',request:0,lastSlotSource:'list-slot',lastSelected:'list-wheel'}})
  const html=renderToStaticMarkup(<UiSessionContext.Provider value={session}><BuildEditor state={s} disabled={false} action={()=>{}} openItem={()=>{}}/></UiSessionContext.Provider>)
  expect(html).toContain('Empty wheel position 4');expect(html).toContain('data-build-empty-position="3"');expect(html).toContain('>Equip</button>')
 })
 it('shares and cleans up one visibility observer per list',()=>{
  const observers:{callback:IntersectionObserverCallback;observe:ReturnType<typeof vi.fn>;unobserve:ReturnType<typeof vi.fn>;disconnect:ReturnType<typeof vi.fn>}[]=[]
  vi.stubGlobal('IntersectionObserver',class{observe=vi.fn();unobserve=vi.fn();disconnect=vi.fn();callback:IntersectionObserverCallback;constructor(callback:IntersectionObserverCallback){this.callback=callback;observers.push(this)}})
  const root={} as Element,a={closest:()=>root} as unknown as Element,b={closest:()=>root} as unknown as Element,first=vi.fn(),second=vi.fn()
  const stopA=watchRowPurchases(a,first),stopB=watchRowPurchases(b,second);expect(observers).toHaveLength(1);expect(first).not.toHaveBeenCalled()
  observers[0].callback([{target:a,isIntersecting:true}]as IntersectionObserverEntry[],{}as IntersectionObserver);expect(first).toHaveBeenCalledWith(true);expect(second).not.toHaveBeenCalled()
  stopA();expect(observers[0].disconnect).not.toHaveBeenCalled();stopB();expect(observers[0].disconnect).toHaveBeenCalledOnce()
 })
})
