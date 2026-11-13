import {sourceRecords} from './fixtures/sourceRecords'
import {describe,it,expect,vi} from 'vitest'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb'
import {freshState,transact} from '../src/game/engine'
import {createSlot,createWheel} from '../src/game/entities'
import {UPGRADE} from '../src/content/upgradeIds'
import {scrapProblem,scrapWarning,scrapUnlocked} from '../src/game/scrapping'
import {decodeSave,encodeSave} from '../src/persistence/codec'
import {SaveRepository} from '../src/persistence/repository'
import {buildSlotDefaults,defaultFilters,nextCollectionSort} from '../src/ui/itemFilters'
import {createUiSession,UiSessionContext} from '../src/ui/uiSession'
import {SlotList} from '../src/ui/SlotList'
import {WheelList} from '../src/ui/WheelList'
import {fullBuild} from './fixtures/build'
const ready=()=>{const s=freshState();s.upgrades[UPGRADE.spinningForSlots]=1;s.slotcha.giftGranted=true;s.guide.step=10;return s}
const fourWheels=()=>{const s=fullBuild();s.wheels.push(createWheel('fourth','add-frame'));return s}
describe('collection filters and views',()=>{
 it('defaults Build types on wheel switches and preserves overrides on the same wheel',()=>{
  const base={...defaultFilters(true),sort:'Recent' as const,descending:true,quality:2,color:'brown' as const,view:'Grid' as const,subtype:'pies' as const}
  const main=buildSlotDefaults(base,{id:'main',type:'Resource'});expect(main.type).toBe('Resource')
  const overridden={...main,type:'All Types' as const};expect(buildSlotDefaults(overridden,{id:'main',type:'Resource'})).toBe(overridden)
  const support=buildSlotDefaults(overridden,{id:'add',type:'Support'});expect(support).toMatchObject({...base,type:'Support',subtype:null,buildWheelId:'add'})
  expect(buildSlotDefaults(support,{id:'main',type:'Resource'}).type).toBe('Resource')
 })
 it('cycles Capacity and Recent, selecting newest-first for Recent',()=>{
  let f=defaultFilters();for(let n=0;n<4;n++)f=nextCollectionSort(f)
  expect(f).toMatchObject({sort:'Recent',descending:true});expect(nextCollectionSort(f).sort).toBe('Name')
  expect(nextCollectionSort(defaultFilters(),true).sort).toBe('Capacity')
 })
 it('renders selectable icon-only grids in owned acquisition order, independently of IDs/names',()=>{
  const s=fourWheels();s.slots.push(createSlot('unusual-id','pie1'));s.inventory.push('unusual-id')
  const session=createUiSession({'Inventory:slot':{...defaultFilters(),sort:'Recent',descending:true,view:'Grid'},'Inventory:wheel':{...defaultFilters(),sort:'Recent',descending:true,view:'Grid'}})
  const render=(node:ReturnType<typeof createElement>)=>renderToStaticMarkup(createElement(UiSessionContext.Provider,{value:session},node))
  const slots=render(createElement(SlotList,{state:s,selectedId:'unusual-id',onSelect:()=>{}}))
  expect(slots).toContain('item-list item-grid');expect(slots).not.toContain('item-summary');expect(slots).toContain('thumbnail-tier');expect(slots).toContain('thumbnail-quality');expect(slots).toContain('thumbnail-purity');expect(slots.indexOf('slot-row-unusual-id')).toBeLessThan(slots.indexOf('slot-row-s1'));expect(slots).toContain('aria-pressed="true"')
  const wheels=render(createElement(WheelList,{state:s,selectedId:'fourth',onSelect:()=>{}}));expect(wheels).not.toContain('item-summary');expect(wheels).toContain('thumbnail-quality');expect(wheels).toContain('thumbnail-purity');expect(wheels).not.toContain('thumbnail-tier');expect(wheels.indexOf('wheel-row-fourth')).toBeLessThan(wheels.indexOf('wheel-row-main'))
 })
 it('sorts by derived capacity rather than effect magnitude or occupied slots',()=>{
  const s=ready();const large=createSlot('large','pie1');large.quality=4;large.purity=9;s.slots.push(large);s.inventory.push('large')
  const session=createUiSession({'Inventory:slot':{...defaultFilters(),sort:'Capacity',descending:true}})
  const html=renderToStaticMarkup(createElement(UiSessionContext.Provider,{value:session},createElement(SlotList,{state:s,selectedId:null,onSelect:()=>{}})))
  expect(html.indexOf('slot-row-large')).toBeLessThan(html.indexOf('slot-row-s1'))
 })
})
describe('scarce collection disposal',()=>{
 it('allows starter/grant slots, protects mounted slots and the last owned resource of either subtype',()=>{
  const s=ready();expect(transact(s,{type:'scrap',kind:'slot',id:'s5'}).slots).toHaveLength(4)
  expect(scrapProblem(s,'slot','s1')).toContain('Unequip')
  const rotation=createSlot('rotation','rotation');s.slots=[rotation];s.inventory=[rotation.id];s.wheels[0].slots.fill(null)
  expect(()=>transact(s,{type:'scrap',kind:'slot',id:rotation.id,confirmedCount:1})).toThrow('Keep at least one Resource')
 })
 it('counts mounted and stored slots, warns at 2–4 resources and 1–4 supports, and rejects stale confirmations',()=>{
  const s=ready();s.wheels[0].slots[3]=null;s.slots=s.slots.filter(x=>x.id!=='s4')
  expect(scrapWarning(s,'slot','s5')).toMatchObject({category:'Resource',count:4})
  const before=structuredClone(s);expect(()=>transact(s,{type:'scrap',kind:'slot',id:'s5'})).toThrow('Confirm');expect(s).toEqual(before)
  expect(()=>transact(s,{type:'scrap',kind:'slot',id:'s5',confirmedCount:3})).toThrow('Confirm')
  expect(transact(s,{type:'scrap',kind:'slot',id:'s5',confirmedCount:4}).scraps).toBe('1')
  const support=createSlot('support','add2');s.slots.push(support);s.inventory.push(support.id)
  expect(scrapWarning(s,'slot','support')).toMatchObject({category:'Support',count:1})
  expect(transact(s,{type:'scrap',kind:'slot',id:'support',confirmedCount:1}).slots.some(x=>x.id==='support')).toBe(false)
 })
 it('requires Wheelcha, protects active wheels and warns against all unlocked positions',()=>{
  const s=fourWheels();expect(scrapUnlocked(s,'wheel')).toBe(false);s.prestige.feeds=8;expect(scrapUnlocked(s,'wheel')).toBe(true);expect(scrapProblem(s,'wheel','main')).toContain('Unequip')
  s.upgrades[UPGRADE.additionalWheelSlot]=1
  expect(scrapWarning(s,'wheel','fourth')).toMatchObject({category:'Wheel',count:4})
  const next=transact(s,{type:'scrap',kind:'wheel',id:'fourth',confirmedCount:4});expect(next.wheelScrapUnlocked).toBe(true);expect(next.wheels).toHaveLength(3);expect(next.scraps).toBe('2.5');expect(scrapUnlocked(decodeSave(encodeSave(next)),'wheel')).toBe(true)
 })
 it('allows inactive granted wheels and returns their mounted slots without rewards for returned slots',()=>{
  const s=fourWheels();s.prestige.feeds=8;s.loadout.supportWheelIds=[];const next=transact(s,{type:'scrap',kind:'wheel',id:'add'})
  expect(next.inventory).toContain('s6');expect(next.slots).toEqual(s.slots);expect(next.scraps).toBe('3');expect(next.lifetimeScraps).toBe('3')
 })
})
async function storage(){const f=new IDBFactory(),repo=new SaveRepository(f,'collections');await repo.open();const db=await new Promise<IDBDatabase>(resolve=>{const q=f.open('collections');q.onsuccess=()=>resolve(q.result)});const write=(k:string,v:unknown)=>new Promise<void>(resolve=>{const t=db.transaction('saves','readwrite');t.objectStore('saves').put(v,k);t.oncomplete=()=>resolve()});const read=(k:string)=>new Promise<unknown>(resolve=>{const q=db.transaction('saves').objectStore('saves').get(k);q.onsuccess=()=>resolve(q.result)});return{repo,db,write,read}}
describe('preserving collection unlock migration',()=>{
 it('archives both schema-16 records, retries failed writes safely, and never migrates twice',async()=>{
  const x=await storage(),wire={...sourceRecords(encodeSave(fourWheels())),version:16};delete (wire as {wheelScrapUnlocked?:boolean}).wheelScrapUnlocked
  try{await x.write('current',wire);await x.write('backup',wire)
   const put=IDBObjectStore.prototype.put,fault=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,v,k){if(k==='backup')throw Error('migration fixture');return put.call(this,v,k)})
   try{await expect(x.repo.load()).rejects.toThrow('migration fixture')}finally{fault.mockRestore()}
   expect(await x.read('current')).toEqual(wire);expect(await x.read('pre-collection-qol-v17')).toBeUndefined()
   const loaded=await x.repo.load();expect(loaded).toMatchObject({kind:'ready',state:{version:freshState().version,wheelScrapUnlocked:true,revision:wire.revision+freshState().version-16}});expect(await x.read('pre-collection-qol-v17')).toEqual({current:wire,backup:wire});expect(await x.repo.load()).toEqual(loaded)
   const newer={...wire,version:freshState().version+1};await x.write('backup',newer);expect((await x.repo.load()).kind).toBe('blocked');expect(await x.read('backup')).toEqual(newer)
  }finally{x.repo.close();x.db.close()}
 })
})
