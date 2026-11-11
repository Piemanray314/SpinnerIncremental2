import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {fullBuild} from './fixtures/build'
import {feedProgress} from '../src/game/feed'
import {ownershipIndex} from '../src/game/ownership'
import {reconcileBuildMemory} from '../src/ui/buildMemory'
import {buildFocus} from '../src/ui/itemSelection'
import {BuildEditor} from '../src/ui/BuildEditor'
import {createUiSession,UiSessionContext} from '../src/ui/uiSession'
import type {BuildMemory} from '../src/ui/uiSession'
import {encodeSave} from '../src/persistence/codec'
const memory=(state:ReturnType<typeof fullBuild>,kind:'slot'|'wheel'):BuildMemory=>({...buildFocus(state,{kind,id:kind==='wheel'?'main':'s1'}),request:0,lastSelected:kind==='wheel'?'list-wheel':'wheel-position',lastSlotSource:'wheel-position'})
describe('Build selections across run replacement',()=>{
 it.each(['slot','wheel'] as const)('renders the %s workbench safely with pre-feed session memory',kind=>{
  const before=fullBuild();before.prestige.feeds=3;before.prestige.earned={pies:'1e+20',rotations:'1e+20',scraps:'1e+20',muffins:'0'}
  const old=memory(before,kind),after=feedProgress(before,1000,()=>.3),wire=encodeSave(after),ui=createUiSession({build:old})
  const html=renderToStaticMarkup(<UiSessionContext.Provider value={ui}><BuildEditor state={after} disabled={false} action={()=>{}} openItem={()=>{}}/></UiSessionContext.Provider>)
  expect(html).toContain('Wheel Workbench');expect(html).toContain('Basic Wheel');expect(html).toContain('editor-wheel');expect(encodeSave(after)).toEqual(wire)
  const focus=reconcileBuildMemory(after,old,ownershipIndex(after));expect(after.wheels.some(w=>w.id===focus.wheelId)).toBe(true);expect(focus.kind).toBe(kind)
 })
 it('keeps valid memory stable and repairs a stale position after a wheel shape changes',()=>{
  const state=fullBuild(),current=memory(state,'slot'),index=ownershipIndex(state);expect(reconcileBuildMemory(state,current,index)).toBe(current)
  const stale={...current,position:100};expect(reconcileBuildMemory(state,stale,index).position).toBe(0)
 })
})
