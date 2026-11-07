import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { freshState, acceptSpin, settleSpin, transact } from '../src/game/engine'
import { encodeSave, decodeSave } from '../src/persistence/codec'
import { Inventory } from '../src/ui/Inventory'
import { RenameDialog } from '../src/ui/RenameDialog'
import { itemNameProblem } from '../src/game/itemNames'
import { getSlot, getWheel } from '../src/game/entities'

describe('owned item renaming',()=>{
 it.each(['slot','wheel'] as const)('renames a %s without changing identity, money, upgrades or placement',kind=>{
  const before=freshState(),id=kind==='slot'?'s1':'main',after=transact(before,{type:'rename-item',kind,id,name:'  New Name 🥧  '})
  const expected=structuredClone(before);expected.revision++;(kind==='slot'?getSlot(expected,id):getWheel(expected,id)).name='New Name 🥧'
  expect(after).toEqual(expected);expect(decodeSave(encodeSave(after))).toEqual(after);expect(before.revision).toBe(0)
 })
 it('allows duplicate item names and keeps frozen accepted names and rewards intact',()=>{
  const state=acceptSpin(freshState(),1000,()=>.3),snapshot=structuredClone(state.pending)
  const renamed=transact(transact(state,{type:'rename-item',kind:'slot',id:'s2',name:'Same Name'}),{type:'rename-item',kind:'wheel',id:'main',name:'Same Name'})
  expect(renamed.pending).toEqual(snapshot);expect(decodeSave(encodeSave(renamed))).toEqual(renamed)
  expect(settleSpin(renamed,3000).last!.landings[0].wheelName).toBe('Basic Wheel')
  expect(acceptSpin(settleSpin(renamed,3000),4000,()=>.3).pending!.landings[0].wheelName).toBe('Same Name')
 })
 it.each(['','   ','a'.repeat(129),'Line\nBreak','Bad\u0000Name'])('rejects invalid names atomically: %j',name=>{
  const s=freshState(),before=structuredClone(s);expect(itemNameProblem(name)).not.toBeNull();expect(()=>transact(s,{type:'rename-item',kind:'slot',id:'s1',name})).toThrow();expect(s).toEqual(before)
 })
 it('accepts the existing 128-unit bound and rejects missing ownership',()=>{
  const state=freshState();expect(itemNameProblem('a'.repeat(128))).toBeNull()
  const long=transact(transact(state,{type:'rename-item',kind:'slot',id:'s2',name:'a'.repeat(128)}),{type:'rename-item',kind:'wheel',id:'main',name:'b'.repeat(128)});const pending=acceptSpin(long,1000,()=>.3);expect(decodeSave(encodeSave(pending))).toEqual(pending)
  expect(()=>transact(state,{type:'rename-item',kind:'wheel',id:'absent',name:'Name'})).toThrow('owned wheel')
  expect(()=>transact(state,{type:'rename-item',kind:'slot',id:'absent',name:'Name'})).toThrow('owned slot')
 })
 it('renders Rename beside Equip for slots/wheels and includes Cancel, Confirm and a name field',()=>{
  const state=freshState();state.guide.step=10
  for(const kind of ['slot','wheel'] as const){const html=renderToStaticMarkup(createElement(Inventory,{state,disabled:false,action:()=>{},selection:{kind,id:kind==='slot'?'s1':'main'},select:()=>{}}));expect(html).toMatch(/>Equipped<\/button><button[^>]*>Rename<\/button>/)}
  const dialog=renderToStaticMarkup(createElement(RenameDialog,{name:'Pie Slot',kind:'slot',disabled:false,confirm:()=>{},cancel:()=>{}}));expect(dialog).toContain('<dialog');expect(dialog).toContain('Cancel');expect(dialog).toContain('Confirm');expect(dialog).toContain('value="Pie Slot"')
 })
})
