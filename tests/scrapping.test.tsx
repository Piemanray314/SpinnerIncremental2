import { createSlot } from '../src/game/entities'
// Pre-guide local migration assertions were replaced by guideFoundation reset coverage.
import {describe,it,expect,vi} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb'
import {freshState as initialState,transact,settleSpin,acceptSpin} from '../src/game/engine'
import {settleSlotcha} from '../src/game/slotcha'
import {scrapValue} from '../src/game/scrapping'
import {encodeSave,decodeSave,decodeArchivedSave} from '../src/persistence/codec'
import {validateSave} from '../src/persistence/schema'
import {SaveRepository} from '../src/persistence/repository'
import {fullBuild} from './fixtures/build'
import v11 from './fixtures/v11.json'
import {orderedCurrencies,formatCurrency} from '../src/presentation/currencies'
import {formatCosts} from '../src/presentation/costs'
import {canAfford,quotePurchase} from '../src/game/costs'
import {recordUpgradeSpending} from '../src/game/spending'
import {migrateRules} from '../src/persistence/rulesMigration'
import {UPGRADE} from '../src/content/upgradeIds'
import {buildFocus} from '../src/ui/itemSelection'
import {Inventory} from '../src/ui/Inventory'

const freshState=()=>{const s=initialState();s.upgrades[UPGRADE.spinningForSlots]=1;s.guide.step=10;const earned=createSlot('s6','pie1');s.slots.push(earned);s.inventory.push(earned.id);s.nextSlot=7;return s}

describe('Scraps ownership and rewards',()=>{
 it('consumes only the unequipped slot and grants its derived capacity once',()=>{
  const state=freshState(),slot=state.slots[5];slot.quality=4;slot.purity=9;slot.baseValue='100';slot.level=80
  state.notifications.inventorySlots=[slot.id];state.notifications.buildSlots=[slot.id]
  const before=structuredClone(state),done=transact(state,{type:'scrap',kind:'slot',id:slot.id})
  expect(scrapValue(state,'slot',slot.id)).toBe('12');expect(done.scraps).toBe('12');expect(done.lifetimeScraps).toBe('12')
  expect(done.slots.some(s=>s.id===slot.id)).toBe(false);expect(done.inventory).not.toContain(slot.id)
  expect(done.notifications.inventorySlots).toEqual([]);expect(done.notifications.buildSlots).toEqual([])
  expect(done.nextSlot).toBe(state.nextSlot);expect(done.upgradeSpending).toEqual(state.upgradeSpending)
  expect(done.pies).toBe(state.pies);expect(done.lifetimeRotations).toBe(state.lifetimeRotations)
  expect(()=>transact(done,{type:'scrap',kind:'slot',id:slot.id})).toThrow('This slot is no longer owned.')
  expect(()=>buildFocus(done,{kind:'slot',id:slot.id})).not.toThrow();expect(state).toEqual(before);expect(decodeSave(encodeSave(done))).toEqual(done)
 })
 it('rejects slots on both active and inactive wheels without changing anything',()=>{
  const state=fullBuild();state.upgrades[UPGRADE.spinningForSlots]=1;state.loadout.supportWheelIds=[]
  for(const id of ['s1','s6'])expect(()=>transact(state,{type:'scrap',kind:'slot',id})).toThrow(/Unequip this slot|cannot be scrapped/)
  expect(state.scraps).toBe('0');expect(state.slots).toHaveLength(7)
 })
 it('rejects active main/support wheels, including empty ones',()=>{
  const state=fullBuild();state.prestige.feeds=8;state.wheels[1].slots=[null];state.inventory.push('s6')
  for(const id of ['main','add'])expect(()=>transact(state,{type:'scrap',kind:'wheel',id})).toThrow('Unequip this wheel')
 })
 it('allows an empty slot inventory and preserves the settled acquisition sequence if its last slot is scrapped',()=>{
  let state=decodeArchivedSave(v11.pending);state.guide.step=10;state=settleSpin(settleSlotcha(state,16000),3000)
  const id=state.slotcha.lastSlotId!;state=transact(state,{type:'scrap',kind:'slot',id})
  expect(state.slotcha.lastSlotId).toBe(id);expect(settleSlotcha(state,99999)).toBe(state)
  expect(()=>validateSave(state)).not.toThrow()
  const s=freshState(),done=transact(s,{type:'scrap',kind:'slot',id:'s6'})
  expect(done.slots).toHaveLength(5);expect(done.inventory).toEqual(['s5']);expect(done.scraps).toBe('1')
  expect(transact(done,{type:'scrap',kind:'slot',id:'s5'}).inventory).toEqual([])
  expect(()=>validateSave(done)).not.toThrow()
 })
 it('permits unequipped disposal during Play without modifying its accepted reward',()=>{
  const s=acceptSpin(freshState(),0,()=>.3)
  expect(transact(s,{type:'scrap',kind:'slot',id:'s6'}).scraps).toBe('1');expect(()=>transact(s,{type:'scrap',kind:'slot',id:'s1'})).toThrow('Finish the spin')
  expect(settleSpin(s,3000).pies).toBe('3')
 })
 it('shows Scrap disabled for mounted items and its exact reward for an available item',()=>{
  const state=freshState(),render=(id:string)=>renderToStaticMarkup(<Inventory state={state} disabled={false} action={()=>{}} selection={{kind:'slot',id}} select={()=>{}} />)
  expect(render('s1')).toMatch(/class="scrap-button" disabled=""/)
  expect(render('s6')).toContain('Gain 1 scrap.');expect(render('s6')).not.toMatch(/class="scrap-button" disabled/)
 })
})

describe('Scraps currency and schema-12 archive interpretation',()=>{
 it('keeps metadata, costs and affordability independent for the third currency',()=>{
  expect(orderedCurrencies()).toEqual(['pies','rotations','scraps','muffins'])
  expect(formatCurrency('1','scraps')).toBe('1 scrap');expect(formatCurrency('0.5','scraps')).toBe('0.5 scraps')
  expect(formatCosts({pies:'2',scraps:'1'})).toContain('1 scrap')
  expect(canAfford({...freshState(),pies:'999',scraps:'0.5'},{scraps:'1'})).toBe(false)
  expect(quotePurchase({...freshState(),scraps:'3'},0,10,'max',()=>({scraps:'1'}))).toMatchObject({count:3,costs:{scraps:'3'}})
 })
 it('inspects archived schema-11 progress and accepted Play/Slotcha without allowing it to resume through the current reader',()=>{
  const state=decodeArchivedSave(v11.pending)
  expect(state.version).toBe(freshState().version);expect(state.revision).toBe(v11.pending.revision+23)
  expect(state.scraps).toBe('0');expect(state.lifetimeScraps).toBe('0')
  expect(state.slots.map(s=>s.id)).toEqual(v11.pending.slots.map(s=>s.i))
  expect(state.pending?.pies.value).toBe('31.4496');expect(state.slotcha.pending?.version).toBe(2)
  const once=encodeSave(state);expect(decodeSave(once)).toEqual(state)
  const done=settleSpin(settleSlotcha(state,16000),3000)
  expect(done.pies).toBe('31.4496');expect(done.slots.at(-1)?.name).toBe(decodeArchivedSave(v11.settled).slots.at(-1)?.name)
 })
 it('round-trips exact scraps spending/refunds without lifetime income or repeated refunds',()=>{
  const s=freshState();s.pies=s.lifetimePies='4';s.scraps=s.lifetimeScraps='2.5'
  const before={pies:s.pies,rotations:s.rotations,scraps:s.scraps,muffins:s.muffins};s.pies='0';s.scraps='0';s.upgrades[UPGRADE.tastyPies]=1
  recordUpgradeSpending(s,UPGRADE.tastyPies,{count:1,costs:{pies:'4',scraps:'2.5'},from:0,to:1,capped:false},before)
  const wire=encodeSave(s);expect(wire.upgradeSpending[UPGRADE.tastyPies]).toEqual({p:['4',0],s:['2.5',0]})
  const policy={current:'scrap-refund-fixture',migrations:[{from:'rules-4',to:'scrap-refund-fixture',refundUpgrades:[UPGRADE.tastyPies]}]}
  const done=migrateRules(decodeSave(wire),policy)
  expect(done.scraps).toBe('2.5');expect(done.lifetimeScraps).toBe('2.5');expect(done.upgrades[UPGRADE.tastyPies]).toBe(0)
  expect(done.creditedRefunds.scraps).toBe('2.5');expect(decodeSave(encodeSave(done,policy),policy)).toEqual(done)
 })
 it('keeps supported spin and older currency-map domains frozen',()=>{
  const spin=structuredClone(v11.pending);spin.pending.c='scraps';expect(()=>decodeSave(spin)).toThrow()
  const old=structuredClone(v11.fresh);Object.assign(old.upgradeSpending[UPGRADE.tastyPies],{s:['0',0]});expect(()=>decodeSave(old)).toThrow('Invalid spending currency')
 })
 it('rejects missing, noncanonical and unfunded new fields, and preserves unknown newer versions',()=>{
  for(const value of [undefined,['0.0',0],['-1',0],['1',0]]){const s=encodeSave(freshState());Object.assign(s,{scraps:value});expect(()=>decodeSave(s)).toThrow()}
  const newer=encodeSave(freshState());Object.assign(newer,{version:freshState().version+1});expect(()=>decodeSave(newer)).toThrow('newer version')
 })
})

async function record(factory:IDBFactory,key:string,value?:unknown){const db=await new Promise<IDBDatabase>(resolve=>{const r=factory.open('scrap-save',1);r.onsuccess=()=>resolve(r.result)});try{return await new Promise<unknown>((resolve,reject)=>{const tx=db.transaction('saves',value===undefined?'readonly':'readwrite'),store=tx.objectStore('saves'),r=value===undefined?store.get(key):store.put(value,key);tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error)})}finally{db.close()}}
describe('Scraps persistence transaction',()=>{
 it('persists one committed reward across reload and refuses stale retries',async()=>{
  const f=new IDBFactory(),r=new SaveRepository(f,'scrap-save'),s=freshState();await r.save(s,null)
  const done=transact(s,{type:'scrap',kind:'slot',id:'s6'});await r.save(done,0);r.close()
  try{const loaded=await r.load();if(loaded.kind!=='ready'||!loaded.state)throw Error('Missing committed save');const restored=loaded.state;expect(restored.scraps).toBe('1');expect(restored.lifetimeScraps).toBe('1');expect(()=>transact(restored,{type:'scrap',kind:'slot',id:'s6'})).toThrow();await expect(r.save(done,0)).rejects.toThrow('changed in another tab');expect(decodeSave(await record(f,'current'))).toEqual(done)}finally{r.close()}
 })
 it('a failed scrap save preserves the item and balance on disk',async()=>{
  const f=new IDBFactory(),r=new SaveRepository(f,'scrap-save');await r.open();await r.save(freshState(),null)
  const s=freshState(),next=transact(s,{type:'scrap',kind:'slot',id:'s6'}),put=IDBObjectStore.prototype.put
  const fault=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value,key){if(key==='current')throw Error('Scrap storage fixture');return put.call(this,value,key)})
  try{await expect(r.save(next,0)).rejects.toThrow('Scrap storage fixture')}finally{fault.mockRestore();r.close()}
  const saved=decodeSave(await record(f,'current'));expect(saved.scraps).toBe('0');expect(saved.inventory).toContain('s6')
 })
})
