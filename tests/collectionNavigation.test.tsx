import {itemPriceFactor} from './fixtures/itemPricing'
import {amount,decimal} from '../src/game/numbers'
import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { UPGRADE } from '../src/content/upgradeIds'
import { freshState, transact } from '../src/game/engine'
import { slotPriceAt, wheelPriceAt, wheelPriceAtV1 } from '../src/game/itemMath'
import { decodeSave, encodeSave } from '../src/persistence/codec'
import { defaultFilters } from '../src/ui/itemFilters'
import { UiSessionContext, createUiSession } from '../src/ui/uiSession'
import type { UiMemory } from '../src/ui/uiSession'
import { SlotList } from '../src/ui/SlotList'
import { WheelList } from '../src/ui/WheelList'
import { BuildEditor } from '../src/ui/BuildEditor'
import { buildFocus } from '../src/ui/itemSelection'
function fixture(){let s=freshState();s.guide={step:10,welcomeDismissed:true};s.pies=s.lifetimePies='1000';s=transact(s,{type:'buy-global',upgradeId:UPGRADE.anotherOne,mode:1});s.slots[0].name='Mounted Pie';s.slots[4].name='Spare Pie';s.wheels[1].name='Stored Support';return s}
const render=(node:ReturnType<typeof createElement>,initial:Partial<UiMemory>)=>renderToStaticMarkup(createElement(UiSessionContext.Provider,{value:createUiSession(initial)},node))
describe('quality/square-root-purity individual price scaling',()=>{
 it.each([[1,1,'1'],[1,20,'1'],[2,1,'40'],[4,9,'160'],[5,16,'250'],[20,1,'4e+21']])('uses clamped factor q=%s p=%s → %s',(q,p,f)=>{expect(itemPriceFactor(Number(q),Number(p))).toBe(f)})
 it('keeps original flooring and wheel ×100 before scaling',()=>{
  expect(slotPriceAt(1,'1',1,1)).toBe('2');expect(slotPriceAt(4,'9',4,9)).toBe('3520')
  expect(wheelPriceAt(0,'2',2,1)).toBe('20000');expect(wheelPriceAt(0,'2',2,2)).toBe(amount(decimal(500).times(itemPriceFactor(2,2))))
  expect(slotPriceAt(1,'0.1',20,20)).toBe(itemPriceFactor(20,20))
 })
 it('preserves wheel-4 payments and uses wheel-6 only for the new purchase',()=>{
  const s=freshState(),wheel=s.wheels[0];wheel.quality=3;wheel.purity=2;wheel.level=1;wheel.priceRevision='wheel-4';wheel.lastUpgradeCost='300000';s.rotations=s.lifetimeRotations='1000000'
  expect(wheelPriceAtV1(0,'1',3,2)).toBe('300000');const before=decodeSave(encodeSave(s));expect(before.wheels[0].lastUpgradeCost).toBe('300000')
  const bought=transact(before,{type:'upgrade-wheel',wheelId:'main'});const paid=wheelPriceAt(1,'1',3,2);expect(bought.rotations).toBe(amount(decimal('1000000').minus(paid)));expect(bought.wheels[0]).toMatchObject({level:2,priceRevision:'wheel-6',lastUpgradeCost:paid})
  expect(encodeSave(bought).wheels[0].p).toBe(6);expect(decodeSave(encodeSave(bought))).toEqual(bought)
 })
})
describe('remembered collection state',()=>{
 it('keeps separate filters for Inventory/Build and Slots/Wheels on remount',()=>{
  const s=fixture(),session=createUiSession({'Inventory:slot':{...defaultFilters(),sort:'Value',descending:true,color:'brown'},'Build:slot':{...defaultFilters(true),type:'Support'},'Inventory:wheel':{...defaultFilters(),type:'Support'}})
  const show=(node:ReturnType<typeof createElement>)=>renderToStaticMarkup(createElement(UiSessionContext.Provider,{value:session},node))
  const slot=()=>show(createElement(SlotList,{state:s,selectedId:'s5',onSelect:()=>{}}))
  const before=slot();expect(before).toContain('Sort: Value');expect(before).toContain('Descending');expect(before).not.toContain('data-testid="slot-row-s2"')
  const wheels=show(createElement(WheelList,{state:s,selectedId:'add',onSelect:()=>{}}));expect(wheels).toContain('data-testid="wheel-row-add"');expect(wheels).not.toContain('data-testid="wheel-row-main"')
  expect(slot()).toBe(before)
  const build=show(createElement(SlotList,{state:s,selectedId:'s5',onSelect:()=>{},notificationContext:'Build',availableOnly:true}));expect(build).toContain('data-testid="slot-row-s6"');expect(build).not.toContain('data-testid="slot-row-s5"');expect(build).toContain('Sort: Name')
 })
 it('resets filters only for a fresh explicit navigation that hides the requested item',()=>{
  const s=fixture(),filters={...defaultFilters(),color:'brown' as const,revealRequest:1}
  const ordinary=render(createElement(SlotList,{state:s,selectedId:'s2',onSelect:()=>{},revealId:'s2',revealRequest:1}),{'Inventory:slot':filters})
  expect(ordinary).not.toContain('data-testid="slot-row-s2"')
  const focused=render(createElement(SlotList,{state:s,selectedId:'s2',onSelect:()=>{},revealId:'s2',revealRequest:2}),{'Inventory:slot':filters})
  expect(focused).toContain('data-testid="slot-row-s2"');expect(focused).toContain('data-testid="slot-row-s5"')
 })
 it('keeps matching filters for explicit focus and applies the warmer selected-item marker',()=>{
  const s=fixture(),html=render(createElement(SlotList,{state:s,selectedId:'s5',onSelect:()=>{},revealId:'s5',revealRequest:2}),{'Inventory:slot':{...defaultFilters(),color:'brown',descending:true,revealRequest:1}})
  expect(html).toContain('Descending');expect(html).not.toContain('data-testid="slot-row-s2"');expect(html).toContain('selected last-selected')
 })
})
describe('Build Open follows the last selected source',()=>{
 const props=()=>({state:fixture(),disabled:false,action:()=>{},openItem:()=>{}})
 it('opens the left-list slot even with a different wheel position selected',()=>{
  const p=props(),b={...buildFocus(p.state,null),position:0,inventoryId:'s5',request:0,lastSelected:'list-slot' as const,lastSlotSource:'list-slot' as const}
  const html=render(createElement(BuildEditor,p),{build:b});expect(html).toContain('title="Open Spare Pie in Inventory."');expect(html).toContain('selected last-selected');expect(html).not.toContain('last-selected-position')
 })
 it('opens the mounted slot and moves the warmer marker onto its sector',()=>{
  const p=props(),b={...buildFocus(p.state,null),position:0,inventoryId:'s5',request:0,lastSelected:'wheel-position' as const,lastSlotSource:'wheel-position' as const}
  const html=render(createElement(BuildEditor,p),{build:b});expect(html).toContain('title="Open Mounted Pie in Inventory."');expect(html).toContain('chosen-position last-selected-position')
 })
 it('opens the selected owned wheel rather than the loaded wheel',()=>{
  const p=props(),b={...buildFocus(p.state,null),kind:'wheel' as const,ownedWheelId:'add',request:0,lastSelected:'list-wheel' as const,lastSlotSource:'list-slot' as const}
  const html=render(createElement(BuildEditor,p),{build:b});expect(html).toContain('title="Open Stored Support in Inventory."');expect(html).toContain('selected last-selected')
 })
 it('an explicit Inventory focus replaces remembered Build focus while ordinary return preserves it',()=>{
  const p=props(),b={...buildFocus(p.state,null),position:0,inventoryId:'s5',request:1,lastSelected:'list-slot' as const,lastSlotSource:'list-slot' as const}
  const ordinary=render(createElement(BuildEditor,{...p,selection:{kind:'slot',id:'s1'},focusRequest:1}),{build:b});expect(ordinary).toContain('title="Open Spare Pie in Inventory."')
  const explicit=render(createElement(BuildEditor,{...p,selection:{kind:'slot',id:'s1'},focusRequest:2}),{build:b});expect(explicit).toContain('title="Open Mounted Pie in Inventory."')
 })
})
