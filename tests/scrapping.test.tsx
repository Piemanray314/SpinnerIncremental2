import {describe,it,expect,vi} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb'
import {freshState,transact,settleSpin,acceptSpin} from '../src/game/engine'
import {settleSlotcha} from '../src/game/slotcha'
import {scrapValue} from '../src/game/scrapping'
import {encodeSave,decodeSave} from '../src/persistence/codec'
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

describe('Scraps ownership and rewards',()=>{
 it('consumes only the unequipped slot and grants its derived capacity once',()=>{
  const state=freshState(),slot=state.slots[4];slot.quality=4;slot.purity=9;slot.baseValue='100';slot.level=80
  state.notifications.inventorySlots=[slot.id];state.notifications.buildSlots=[slot.id]
  const before=structuredClone(state),done=transact(state,{type:'scrap',kind:'slot',id:slot.id})
  expect(scrapValue(state,'slot',slot.id)).toBe('12');expect(done.scraps).toBe('12');expect(done.lifetimeScraps).toBe('12')
  expect(done.slots.some(s=>s.id===slot.id)).toBe(false);expect(done.inventory).not.toContain(slot.id)
  expect(done.notifications.inventorySlots).toEqual([]);expect(done.notifications.buildSlots).toEqual([])
  expect(done.nextSlot).toBe(state.nextSlot);expect(done.upgradeSpending).toEqual(state.upgradeSpending)
  expect(done.pies).toBe(state.pies);expect(done.lifetimeRotations).toBe(state.lifetimeRotations)
  expect(()=>transact(done,{type:'scrap',kind:'slot',id:slot.id})).toThrow('Select an owned slot')
  expect(()=>buildFocus(done,{kind:'slot',id:slot.id})).not.toThrow();expect(state).toEqual(before);expect(decodeSave(encodeSave(done))).toEqual(done)
 })
 it('rejects slots on both active and inactive wheels without changing anything',()=>{
  const state=fullBuild();state.loadout.supportWheelIds=[]
  for(const id of ['s1','s6'])expect(()=>transact(state,{type:'scrap',kind:'slot',id})).toThrow('Unequip this slot')
  expect(state.scraps).toBe('0');expect(state.slots).toHaveLength(7)
 })
 it('rejects active main/support wheels, including empty ones',()=>{
  const state=fullBuild();state.wheels[1].slots=[null];state.inventory.push('s6')
  for(const id of ['main','add'])expect(()=>transact(state,{type:'scrap',kind:'wheel',id})).toThrow('Unequip this wheel')
 })
 it('uses maximum wheel capacity, returns mounted slots unchanged and clears only its unread sources',()=>{
  const state=fullBuild();state.loadout.supportWheelIds=['multiply'];state.notifications.inventoryWheels=['add','multiply'];state.notifications.buildWheels=['add']
  const slot=structuredClone(state.slots.find(s=>s.id==='s6')),done=transact(state,{type:'scrap',kind:'wheel',id:'add'})
  expect(done.scraps).toBe('0.5');expect(done.lifetimeScraps).toBe('0.5')
  expect(done.inventory).toEqual(['s5','s6']);expect(done.slots.find(s=>s.id==='s6')).toEqual(slot)
  expect(done.wheels.map(w=>w.id)).toEqual(['main','multiply']);expect(done.notifications.inventoryWheels).toEqual(['multiply']);expect(done.notifications.buildWheels).toEqual([])
  expect(()=>buildFocus(done,{kind:'wheel',id:'add'})).not.toThrow();expect(done.loadout).toEqual(state.loadout);expect(done.upgrades).toEqual(state.upgrades)
  expect(decodeSave(encodeSave(done))).toEqual(done)
  const empty=structuredClone(state);empty.wheels[1].slots=[null];empty.inventory.push('s6')
  expect(scrapValue(empty,'wheel','add')).toBe('0.5')
 })
 it('allows an empty slot inventory and preserves the settled acquisition sequence if its last slot is scrapped',()=>{
  let state=decodeSave(v11.pending);state=settleSpin(settleSlotcha(state,16000),3000)
  const id=state.slotcha.lastSlotId!;state=transact(state,{type:'scrap',kind:'slot',id})
  expect(state.slotcha.lastSlotId).toBe(id);expect(settleSlotcha(state,99999)).toBe(state)
  expect(()=>validateSave(state)).not.toThrow()
  const s=freshState();s.inventory.push(...s.wheels[0].slots.filter((id):id is string=>id!==null));s.wheels[0].slots.fill(null)
  let done=s;for(const slot of s.slots)done=transact(done,{type:'scrap',kind:'slot',id:slot.id})
  expect(done.slots).toEqual([]);expect(done.scraps).toBe('5');expect(()=>validateSave(done)).not.toThrow()
 })
 it('pauses disposal during accepted Play without modifying the accepted reward',()=>{
  const s=acceptSpin(freshState(),0,()=>.3)
  expect(()=>transact(s,{type:'scrap',kind:'slot',id:'s5'})).toThrow('Finish the spin')
  expect(settleSpin(s,3000).pies).toBe('3')
 })
 it('shows Scrap disabled for mounted items and its exact reward for an available item',()=>{
  const state=freshState(),render=(id:string)=>renderToStaticMarkup(<Inventory state={state} disabled={false} action={()=>{}} selection={{kind:'slot',id}} select={()=>{}} />)
  expect(render('s1')).toMatch(/class="scrap-button" disabled=""/)
  expect(render('s5')).toContain('Gain 1 scrap.');expect(render('s5')).not.toMatch(/class="scrap-button" disabled/)
 })
})

describe('Scraps currency and schema 12',()=>{
 it('keeps metadata, costs and affordability independent for the third currency',()=>{
  expect(orderedCurrencies()).toEqual(['pies','rotations','scraps'])
  expect(formatCurrency('1','scraps')).toBe('1 scrap');expect(formatCurrency('0.5','scraps')).toBe('0.5 scraps')
  expect(formatCosts({pies:'2',scraps:'1'})).toContain('1 scrap')
  expect(canAfford({...freshState(),pies:'999',scraps:'0.5'},{scraps:'1'})).toBe(false)
  expect(quotePurchase({...freshState(),scraps:'3'},0,10,'max',()=>({scraps:'1'}))).toMatchObject({count:3,costs:{scraps:'3'}})
 })
 it('preserves schema-11 progress and accepted Play/Slotcha while initializing only new funding to zero',()=>{
  const state=decodeSave(v11.pending)
  expect(state.version).toBe(12);expect(state.revision).toBe(v11.pending.revision+1)
  expect(state.scraps).toBe('0');expect(state.lifetimeScraps).toBe('0')
  expect(state.slots.map(s=>s.id)).toEqual(v11.pending.slots.map(s=>s.i))
  expect(state.pending?.pies.value).toBe('31.4496');expect(state.slotcha.pending?.version).toBe(2)
  const once=encodeSave(state);expect(decodeSave(once)).toEqual(state)
  const done=settleSpin(settleSlotcha(state,16000),3000)
  expect(done.pies).toBe('31.4496');expect(done.slots.at(-1)?.name).toBe(decodeSave(v11.settled).slots.at(-1)?.name)
 })
 it('round-trips exact scraps spending/refunds without lifetime income or repeated refunds',()=>{
  const s=freshState();s.pies=s.lifetimePies='4';s.scraps=s.lifetimeScraps='2.5'
  const before={pies:s.pies,rotations:s.rotations,scraps:s.scraps};s.pies='0';s.scraps='0';s.upgrades[UPGRADE.tastyPies]=1
  recordUpgradeSpending(s,UPGRADE.tastyPies,{count:1,costs:{pies:'4',scraps:'2.5'},from:0,to:1,capped:false},before)
  const wire=encodeSave(s);expect(wire.upgradeSpending[UPGRADE.tastyPies]).toEqual({p:['4',0],s:['2.5',0]})
  const policy={current:'scrap-refund-fixture',migrations:[{from:'rules-2',to:'scrap-refund-fixture',refundUpgrades:[UPGRADE.tastyPies]}]}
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
  const newer=encodeSave(freshState());Object.assign(newer,{version:13});expect(()=>decodeSave(newer)).toThrow('newer version')
 })
})

async function record(factory:IDBFactory,key:string,value?:unknown){const db=await new Promise<IDBDatabase>(resolve=>{const r=factory.open('scrap-save',1);r.onsuccess=()=>resolve(r.result)});try{return await new Promise<unknown>((resolve,reject)=>{const tx=db.transaction('saves',value===undefined?'readonly':'readwrite'),store=tx.objectStore('saves'),r=value===undefined?store.get(key):store.put(value,key);tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error)})}finally{db.close()}}
describe('Scraps persistence transaction',()=>{
 it('archives/migrates schema-11 checkpoints together once',async()=>{
  const f=new IDBFactory(),r=new SaveRepository(f,'scrap-save');await r.open();await record(f,'current',v11.pending);await record(f,'backup',v11.fresh)
  try{expect(await r.load()).toMatchObject({kind:'ready',state:{version:12,scraps:'0'}});expect(await record(f,'pre-rules-migration')).toEqual({current:v11.pending,backup:v11.fresh});const current=await record(f,'current');await r.load();expect(await record(f,'current')).toEqual(current)}finally{r.close()}
 })
 it('persists one committed reward across reload and refuses stale retries',async()=>{
  const f=new IDBFactory(),r=new SaveRepository(f,'scrap-save'),s=freshState();await r.save(s,null)
  const done=transact(s,{type:'scrap',kind:'slot',id:'s5'});await r.save(done,0);r.close()
  try{const loaded=await r.load();if(loaded.kind!=='ready'||!loaded.state)throw Error('Missing committed save');const restored=loaded.state;expect(restored.scraps).toBe('1');expect(restored.lifetimeScraps).toBe('1');expect(()=>transact(restored,{type:'scrap',kind:'slot',id:'s5'})).toThrow();await expect(r.save(done,0)).rejects.toThrow('changed in another tab');expect(decodeSave(await record(f,'current'))).toEqual(done)}finally{r.close()}
 })
 it('a failed scrap save preserves the item and balance on disk',async()=>{
  const f=new IDBFactory(),r=new SaveRepository(f,'scrap-save');await r.open();await r.save(freshState(),null)
  const s=freshState(),next=transact(s,{type:'scrap',kind:'slot',id:'s5'}),put=IDBObjectStore.prototype.put
  const fault=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value,key){if(key==='current')throw Error('Scrap storage fixture');return put.call(this,value,key)})
  try{await expect(r.save(next,0)).rejects.toThrow('Scrap storage fixture')}finally{fault.mockRestore();r.close()}
  const saved=decodeSave(await record(f,'current'));expect(saved.scraps).toBe('0');expect(saved.inventory).toContain('s5')
 })
})
