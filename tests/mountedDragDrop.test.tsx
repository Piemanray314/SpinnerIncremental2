import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {freshState,transact,acceptSpin} from '../src/game/engine'
import {UPGRADE} from '../src/content/upgradeIds'
import {planBuildDrop} from '../src/ui/buildDrop'
import {BuildEditor} from '../src/ui/BuildEditor'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {fullBuild} from './fixtures/build'
import type {BuildDragItem} from '../src/ui/buildDrop'
const mounted:BuildDragItem={kind:'slot',id:'s1',from:{wheelId:'main',position:0}}
function ready(){const s=freshState();s.guide.step=12;s.upgrades[UPGRADE.anotherOne]=1;s.upgrades[UPGRADE.spinningForSlots]=1;return s}

describe('mounted Build drag actions',()=>{
 it('exchanges occupied positions atomically and preserves items, inventory and the original snapshot',()=>{
  const s=ready(),before=structuredClone(s),plan=planBuildDrop(s,mounted,{wheelId:'main',position:1})
  expect(plan.problem).toBeNull();const next=transact(s,plan.action!)
  expect(next.wheels[0].slots).toEqual(['s2','s1','s3','s4']);expect(next.inventory).toEqual(s.inventory)
  expect(next.slots).toEqual(s.slots);expect(next.revision).toBe(s.revision+1);expect(s).toEqual(before)
  expect(decodeSave(encodeSave(next))).toEqual(next)
 })
 it('moves into empty positions and treats the original position as a no-op',()=>{
  const s=transact(ready(),{type:'remove-slot',wheelId:'main',position:1})
  const plan=planBuildDrop(s,mounted,{wheelId:'main',position:1}),next=transact(s,plan.action!)
  expect(next.wheels[0].slots).toEqual([null,'s1','s3','s4']);expect(next.inventory).toEqual(s.inventory)
  expect(planBuildDrop(s,mounted,{wheelId:'main',position:0})).toEqual({action:null,problem:null})
  expect(transact(s,{type:'move-slot',wheelId:'main',position:0,slotId:'s1',targetWheelId:'main',targetPosition:0})).toBe(s)
 })
 it('returns the grabbed item to Inventory with a stale-position guard',()=>{
  const s=ready(),plan=planBuildDrop(s,mounted,{kind:'inventory'}),next=transact(s,plan.action!)
  expect(next.wheels[0].slots[0]).toBeNull();expect(next.inventory).toEqual(['s5','s1']);expect(next.slots).toEqual(s.slots)
  const changed=transact(s,{type:'swap',wheelId:'main',position:0,inventorySlotId:'s5'}),before=structuredClone(changed)
  expect(()=>transact(changed,plan.action!)).toThrow('position');expect(changed).toEqual(before)
  expect(planBuildDrop(changed,mounted,{kind:'inventory'}).problem).toContain('changed')
 })
 it('checks compatibility and both resulting wheel capacities for mounted exchanges',()=>{
  const s=fullBuild(),from:BuildDragItem={kind:'slot',id:'s6',from:{wheelId:'add',position:0}}
  const plan=planBuildDrop(s,from,{wheelId:'multiply',position:0}),next=transact(s,plan.action!)
  expect(next.wheels[1].slots[0]).toBe('s7');expect(next.wheels[2].slots[0]).toBe('s6');expect(decodeSave(encodeSave(next))).toEqual(next)
  expect(planBuildDrop(s,mounted,{wheelId:'add',position:0}).problem).toContain('does not fit')
  s.slots.find(slot=>slot.id==='s7')!.baseValue='100'
  expect(()=>encodeSave(s)).not.toThrow() // Seven capacity fits its original wheel, but not the other frame.
  const rejected=planBuildDrop(s,from,{wheelId:'multiply',position:0})
  expect(rejected).toEqual({action:null,problem:'Not enough capacity.'});expect(()=>transact(s,plan.action!)).toThrow('Not enough capacity')
 })
 it('rechecks stale sources and pending spins for every destination',()=>{
  const s=ready(),pending=acceptSpin(s,1000,()=>.3),before=structuredClone(pending)
  for(const target of [{kind:'inventory' as const},{kind:'scrap' as const},{wheelId:'main',position:1}])expect(planBuildDrop(pending,mounted,target).problem).toContain('Finish the spin')
  expect(()=>transact(pending,{type:'move-slot',wheelId:'main',position:0,slotId:'s1',targetWheelId:'main',targetPosition:1})).toThrow('Finish the spin')
  expect(pending).toEqual(before)
  expect(planBuildDrop(s,{...mounted,id:'s2'},{wheelId:'main',position:1}).problem).toContain('changed')
 })
 it('targets the dragged equipped slot for scrapping, retaining opt-in confirmation and rewards',()=>{
  let s=ready();s.confirmScrapping=false;s=transact(s,{type:'scrap',kind:'slot',id:'s5'});s.confirmScrapping=true
  const plan=planBuildDrop(s,mounted,{kind:'scrap'})
  expect(plan.action).toEqual({type:'scrap-equipped',wheelId:'main',position:0,slotId:'s1'})
  expect(()=>transact(s,plan.action!)).toThrow('Confirm before scrapping')
  const before=structuredClone(s),confirmed=transact(s,{...plan.action!,confirmedCount:4} as Parameters<typeof transact>[1])
  expect(confirmed.slots.some(slot=>slot.id==='s1')).toBe(false);expect(confirmed.wheels[0].slots[0]).toBeNull();expect(confirmed.scraps).toBe('2');expect(s).toEqual(before)
  const direct=transact({...s,confirmScrapping:false},plan.action!);expect(direct.slots).toEqual(confirmed.slots)
  expect(planBuildDrop(ready(),{kind:'slot',id:'s5'},{kind:'scrap'}).action).toBeNull()
 })
 it('keeps the last Resource slot and ignores a drop blocked by the UI',()=>{
  const s=ready();s.slots=s.slots.slice(0,1);s.inventory=[];s.wheels[0].slots=['s1',null,null,null]
  expect(planBuildDrop(s,mounted,{kind:'scrap'}).problem).toContain('at least one')
  expect(planBuildDrop(s,mounted,{kind:'inventory'},true).action).toBeNull()
 })
 it('exposes mounted sources, scrap and column targets, and topmost overlays without helper copy',()=>{
  const html=renderToStaticMarkup(<BuildEditor state={ready()} disabled={false} action={()=>{}} openItem={()=>{}} selection={{kind:'slot',id:'s1'}}/>)
  expect(html).not.toContain('Drag an item onto the wheel');expect(html).toContain('data-build-workbench="main"');expect(html).toContain('data-build-scrap="true"')
  expect(html).toContain('data-build-slot="s1"');expect(html).toContain('data-build-thumbnail="s1"');expect(html).toContain('data-build-hover-overlay="true"')
  expect(html.indexOf('class="wheel-sector-overlay"')).toBeGreaterThan(html.lastIndexOf('data-build-position='))
 })
})
