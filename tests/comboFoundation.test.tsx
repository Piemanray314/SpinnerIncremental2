import {describe,it,expect,vi} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {IDBFactory,IDBObjectStore} from 'fake-indexeddb'
import {freshState,transact,acceptSpin,settleSpin} from '../src/game/engine'
import {UPGRADE} from '../src/content/upgradeIds'
import {UPGRADES} from '../src/content/upgrades'
import {validateCatalog} from '../src/content/validation'
import {upgradeVisible} from '../src/game/guide'
import {slotPriceAt,wheelPriceAt,capacityBonusAtLevel} from '../src/game/itemMath'
import {wheelCapacity,replacementProblem} from '../src/game/entities'
import {comboOutcome,freshCombo} from '../src/game/combos'
import {globalCost,quotePurchase} from '../src/game/costs'
import {decimal} from '../src/game/numbers'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {SaveRepository} from '../src/persistence/repository'
import {WheelView} from '../src/ui/WheelView'
import v13 from './fixtures/v13.json'
const funded=()=>{const s=freshState(1000);s.guide={step:10,welcomeDismissed:true};s.pies=s.lifetimePies=s.rotations=s.lifetimeRotations='1e+10000';return s}
function supports(){let s=funded();for(const id of [UPGRADE.anotherOne,UPGRADE.multipliers,UPGRADE.comboGamer])s=transact(s,{type:'buy-global',upgradeId:id,mode:1});for(const [id,slot] of [['add','s6'],['multiply','s7']]){s=transact(s,{type:'add-wheel',wheelId:id});s=transact(s,{type:'swap',wheelId:id,position:0,inventorySlotId:slot})}return s}
const paying=()=>{let i=0;return()=>[.3,.9,.1,.9,.1,.9][i++%6]}
const spin=(s:ReturnType<typeof freshState>)=>settleSpin(acceptSpin(s,1000,paying()),3000)

describe('approved combo and level rules',()=>{
 it('validates the catalog and lifetime/prerequisite visibility with permanent IDs',()=>{
  expect(()=>validateCatalog()).not.toThrow();const s=freshState();const combo=UPGRADES.find(u=>u.id===UPGRADE.comboGamer)!
  s.lifetimePies='20000';expect(upgradeVisible(s,combo)).toBe(false);s.lifetimePies='20000.1';expect(upgradeVisible(s,combo)).toBe(true)
  expect(globalCost(UPGRADE.comboGamer,0)).toEqual({pies:'100000'});expect(globalCost(UPGRADE.strongoCombo,0)).toEqual({pies:'1000000'});expect(globalCost(UPGRADE.strongoCombo,1)).toEqual({pies:'10000000'})
  expect(globalCost(UPGRADE.comboCongo,1)).toEqual({pies:'2800000000000'});expect(globalCost(UPGRADE.scalingCombo,0)).toEqual({pies:'1000000000'})
  const expected=1e9*4*Math.pow(2,Math.pow(2,.02));expect(Number(globalCost(UPGRADE.scalingCombo,1).pies)).toBeCloseTo(expected,3)
  expect(quotePurchase(funded(),1000,Number.MAX_SAFE_INTEGER,1,l=>globalCost(UPGRADE.scalingCombo,l),{monotone:true})).toMatchObject({count:0,unavailable:'numeric'})
  expect(quotePurchase(funded(),90,90,'max',l=>globalCost(UPGRADE.comboCongo,l))).toMatchObject({count:0,capped:true})
 })
 it('uses purchased levels and scales higher ratings after flooring',()=>{
  expect(slotPriceAt(1,'1',1,1)).toBe('2');expect(wheelPriceAt(0,'1',1,1)).toBe('400')
  expect(Number(slotPriceAt(1,'1',3,2))).toBeCloseTo(18*Math.pow(10,Math.SQRT2),8);expect(Number(wheelPriceAt(0,'1',3,2))).toBeCloseTo(3600*Math.pow(10,Math.SQRT2),7)
 })
 it('grants one slot in each 5/6-position frame and adds capacity by 1,1,2,2,3,3',()=>{
  const s=supports();expect(s.wheels[1].slots).toEqual(['s6',null,null,null,null]);expect(s.wheels[2].slots).toEqual(['s7',null,null,null,null,null])
  expect([0,1,2,3,4,5,6].map(capacityBonusAtLevel)).toEqual([0,1,2,4,6,9,12])
  expect(wheelCapacity(s.wheels[1],s)).toBe(5);s.wheels[1].level=3;expect(wheelCapacity(s.wheels[1],s)).toBe(9)
  s.slots[4].quality=3;s.slots[4].purity=2;expect(replacementProblem(s,s.wheels[0],0,'s5')).toContain('capacity');s.wheels[0].level=2;expect(replacementProblem(s,s.wheels[0],0,'s5')).toBeNull()
 })
 it('counts the second matching color as Combo 1 and caps only the effective count',()=>{
  const p={unlocked:true,strongo:0,congo:0,scaling:0};let r=comboOutcome('w',freshCombo(),'brown',p);expect(r.count).toBe(0);expect(r.calculation.value).toBe('1')
  r=comboOutcome('w',r,'brown',p);expect(r.count).toBe(1);expect(r.calculation.value).toBe('1.1')
  expect(comboOutcome('w',{color:'brown',count:99},'brown',p)).toMatchObject({count:100,calculation:{value:'2'}})
  expect(comboOutcome('w',r,'white',p).count).toBe(0);expect(comboOutcome('w',r,null,p).color).toBeNull()
  expect(comboOutcome('w',{color:'brown',count:99},'brown',{unlocked:true,strongo:2,congo:0,scaling:100}).calculation.value).toBe('25.4')
 })
 it('matches independent ordered support payouts and separate active-wheel combo factors',()=>{
  let s=supports();s=spin(s);expect(s.last!.pies.value).toBe('8.181');expect(s.wheels.every(w=>w.combo.count===0)).toBe(true)
  s=spin(s);expect(s.last!.pies.value).toBe('10.888911');s=spin(s);expect(s.last!.pies.value).toBe('14.136768')
  s.loadout.supportWheelIds.reverse();for(const w of s.wheels)w.combo={color:null,count:0}
  s=spin(spin(s));expect(s.last!.pies.value).toBe('9.243795')
 })
 it('uses 2x criticals, keeps travel rotations separate, and freezes mid-spin upgrades',()=>{
  let s=supports();s.upgrades[UPGRADE.luckyWheels]=50;s=spin(s)
  const rng=()=>{let i=0;return()=>[.3,.3,.1,.3,.1,.3][i++%6]};let accepted=acceptSpin(s,1000,rng());const snapshot=structuredClone(accepted.pending)
  expect(accepted.pending!.pies.value).toBe('87.111288');expect(accepted.pending!.landings[0].critical.calculation.value).toBe('2')
  accepted=transact(accepted,{type:'buy-global',upgradeId:UPGRADE.strongoCombo,mode:1});expect(accepted.pending).toEqual(snapshot)
  const done=settleSpin(decodeSave(encodeSave(accepted)),3000);expect(done.last!.pies.value).toBe('87.111288');expect(done.last!.rotations.value).toBe(decimal(done.last!.landings.reduce((sum,l)=>sum+l.travel,0)).div(360).toString());expect(settleSpin(done,99999)).toBe(done)
  let rotation=supports();rotation.loadout.supportWheelIds=[];rotation.slots[1].definitionId='rotation';rotation.slots[1].baseValue='0.1';rotation.upgrades[UPGRADE.luckyWheels]=50
  for(let i=0;i<2;i++)rotation=settleSpin(acceptSpin(rotation,1000,()=>.3),3000)
  expect(rotation.last!.rotations.value).toBe(decimal('0.1').times(decimal('2.2').log(10).plus(1)).plus(3).toString()) // 3 physical +0.1 × (1+log10(2×1.1)).
 })
 it('resets on unequip or replacing an active wheel with a stored wheel, but preserves reordering and active swaps',()=>{
  let s=spin(spin(supports()));expect(s.wheels[1].combo.count).toBe(1)
  s=transact(s,{type:'reorder',wheelId:'add',direction:1});expect(s.wheels[1].combo.count).toBe(1)
  s=transact(s,{type:'swap-wheel',activeWheelId:'add',selectedWheelId:'multiply'});expect(s.wheels.every(w=>w.combo.count===1)).toBe(true)
  s=transact(s,{type:'remove-wheel',wheelId:'add'});expect(s.wheels[1].combo).toEqual(freshCombo());expect(s.wheels[2].combo.count).toBe(1)
  s=transact(s,{type:'swap-wheel',activeWheelId:'multiply',selectedWheelId:'add',confirmedSlots:s.wheels.find(w=>w.id==='multiply')!.slots});expect(s.wheels[2].combo).toEqual(freshCombo())
 })
 it('round-trips combo history/accepted results and refuses inconsistent saved histories',()=>{
  const s=acceptSpin(spin(supports()),1000,paying()),wire=encodeSave(s)
  expect(decodeSave(wire)).toEqual({...s,last:null});const changed=structuredClone(wire);changed.wheels[0].h[1]=90;expect(()=>decodeSave(changed)).toThrow('combo history')
  const bad=structuredClone(wire);bad.pending!.l[0].h![4]=20;expect(()=>decodeSave(bad)).toThrow('combo count')
 })
})

describe('schema-13 preserving frame/payment transition',()=>{
 it('preserves balances, purchased levels/payments and accepted 3x-critical outcomes while expanding frames',()=>{
  const s=decodeSave(v13.pending);expect(s.version).toBe(freshState().version);expect(s.revision).toBe(v13.pending.revision+16);expect(s.pending!.pies.value).toBe('262.44')
  expect(s.wheels[1].slots).toEqual(['s6',null,null,null,null]);expect(s.wheels[2].slots).toHaveLength(6);expect(s.wheels.every(w=>w.combo.count===0)).toBe(true)
  expect(s.pies).toBe('1e+10000');expect(settleSpin(s,3000).last!.pies.value).toBe('262.44')
  expect(renderToStaticMarkup(<WheelView state={s} wheel={s.wheels[1]} />)).toContain('Basic Support: +2.4')
  const priced=decodeSave(v13.priced);expect(priced.wheels[1].lastUpgradeCost).toBe('300');expect(priced.wheels[1].priceRevision).toBe('wheel-3');expect(wheelCapacity(priced.wheels[1],priced)).toBe(6)
  expect(decodeSave(encodeSave(s))).toEqual(s)
 })
 it('rejects forged old frame sizes, future headers and repeated application of the source transition',()=>{
  const bad=structuredClone(v13.pending);bad.wheels[1].s.push(null as never);expect(()=>decodeSave(bad)).toThrow('wheel frame')
  expect(()=>decodeSave({...encodeSave(freshState()),version:freshState().version+1})).toThrow('newer')
  expect(()=>decodeSave({...v13.fresh,version:7,encoding:2})).toThrow('newer')
  const futurePrice=encodeSave(freshState());Object.assign(futurePrice.wheels[0],{p:7});expect(()=>decodeSave(futurePrice)).toThrow('newer')
  const once=decodeSave(v13.fresh);expect(decodeSave(encodeSave(once)).revision).toBe(once.revision)
 })
})

async function record(f:IDBFactory,key:string,value?:unknown){const db=await new Promise<IDBDatabase>(resolve=>{const r=f.open('combo-transition',1);r.onsuccess=()=>resolve(r.result)});try{return await new Promise<unknown>((resolve,reject)=>{const tx=db.transaction('saves',value===undefined?'readonly':'readwrite'),store=tx.objectStore('saves'),r=value===undefined?store.get(key):store.put(value,key);tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error)})}finally{db.close()}}
describe('atomic combo baseline transition',()=>{
 it('archives both originals and migrates each once without settling an accepted reward early',async()=>{
  const f=new IDBFactory(),r=new SaveRepository(f,'combo-transition');await r.open();await record(f,'current',v13.pending);await record(f,'backup',v13.fresh)
  try{const loaded=await r.load();expect(loaded.kind).toBe('ready');if(loaded.kind!=='ready'||!loaded.state)throw Error('Missing migration');const state=loaded.state;expect(state.pending!.pies.value).toBe('262.44');expect(state.settled).toBe(v13.pending.settled);expect(await record(f,'pre-combo-update-v14')).toEqual({current:v13.pending,backup:v13.fresh});expect((await record(f,'current') as {version:number}).version).toBe(freshState().version);expect((await r.load())).toEqual(loaded);const done=settleSpin(state,3000);await r.save(done,state.revision);expect((await r.load())).toEqual({kind:'ready',state:{...done,last:null}})}finally{r.close()}
 })
 it('rolls back the whole pair/archive on failure and protects newer recovery data',async()=>{
  const f=new IDBFactory(),r=new SaveRepository(f,'combo-transition');await r.open();await record(f,'current',v13.pending);await record(f,'backup',v13.fresh)
  const put=IDBObjectStore.prototype.put,fault=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value,key){if(key==='backup')throw Error('Combo migration fixture');return put.call(this,value,key)})
  try{await expect(r.load()).rejects.toThrow('Combo migration fixture')}finally{fault.mockRestore()}
  expect(await record(f,'current')).toEqual(v13.pending);expect(await record(f,'pre-combo-update-v14')).toBeUndefined()
  const future={...encodeSave(freshState()),version:freshState().version+1};await record(f,'backup',future);expect((await r.load()).kind).toBe('blocked');expect(await record(f,'current')).toEqual(v13.pending);expect(await record(f,'backup')).toEqual(future);r.close()
 })
 it('retains the previous quality price interpretation until the next real purchase',()=>{
  let s=decodeSave(v13.priced);s=transact(s,{type:'upgrade-wheel',wheelId:'add'});expect(Number(s.wheels[1].lastUpgradeCost)).toBeCloseTo(10800*Math.pow(10,Math.SQRT2),6);expect(s.wheels[1].priceRevision).toBe('wheel-6');expect(()=>decodeSave(encodeSave(s))).not.toThrow()
 })
})
