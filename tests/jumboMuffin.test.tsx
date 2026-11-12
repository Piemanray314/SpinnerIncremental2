import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {UPGRADE} from '../src/content/upgradeIds'
import {MUFFIN_FLAVORS} from '../src/content/muffins'
import {freshState,transact,acceptSpin,settleSpin} from '../src/game/engine'
import {globalCost} from '../src/game/costs'
import {createWheel,wheelCapacity,usedCapacity} from '../src/game/entities'
import {feedProgress} from '../src/game/feed'
import {scrapValue} from '../src/game/scrapping'
import {decodeSave,encodeSave} from '../src/persistence/codec'
import {upgradeCurrentEffect} from '../src/presentation/upgradeEffects'
import {planBuildDrop} from '../src/ui/buildDrop'
import {createInventoryQuotes} from '../src/ui/inventoryQuotes'
import {BuildEditor} from '../src/ui/BuildEditor'
import {WheelList} from '../src/ui/WheelList'
import {MuffinMonster} from '../src/ui/MuffinMonster'
import {createUiSession,UiSessionContext} from '../src/ui/uiSession'
import {fullBuild} from './fixtures/build'

const jumbo=UPGRADE.jumboMuffin
function ready(){const s=freshState();s.guide.step=14;s.prestige.feeds=1;s.muffins=s.lifetimeMuffins='1e+60';return s}

describe('Jumbo Muffin',()=>{
 it('has the requested copy, exact exponential prices and a 50-level purchase cap',()=>{
  expect(MUFFIN_FLAVORS.find(f=>f.id===jumbo)).toEqual({id:jumbo,name:'Jumbo Muffin',description:"Woah, that's gotta be like 3 stories tall. Increase capacity on all wheels per level.",maxLevel:50})
  expect([0,1,49].map(level=>globalCost(jumbo,level))).toEqual([{muffins:'100'},{muffins:'1000'},{muffins:'1e+51'}])
  const s=ready(),maxed=transact(s,{type:'buy-global',upgradeId:jumbo,mode:'max'})
  expect(maxed.upgrades[jumbo]).toBe(50);expect(wheelCapacity(maxed.wheels[0],maxed)).toBe(54)
  expect(()=>transact(maxed,{type:'buy-global',upgradeId:jumbo,mode:1})).toThrow()
  expect(decodeSave(encodeSave(maxed))).toEqual(maxed)
  expect(s.upgrades[jumbo]).toBe(0)
 })
 it('requires the exact first price, records the debit and respects the first-feed gate',()=>{
  const s=ready();s.muffins=s.lifetimeMuffins='99.99999999999999999999999999999999999999'
  expect(()=>transact(s,{type:'buy-global',upgradeId:jumbo,mode:1})).toThrow()
  s.muffins=s.lifetimeMuffins='100'
  expect(()=>transact({...s,prestige:{...s.prestige,feeds:0}},{type:'buy-global',upgradeId:jumbo,mode:1})).toThrow()
  const bought=transact(s,{type:'buy-global',upgradeId:jumbo,mode:100})
  expect(bought.upgrades[jumbo]).toBe(1);expect(bought.muffins).toBe('0');expect(bought.upgradeSpending[jumbo]).toEqual({muffins:'100'})
 })
 it('adds capacity to equipped, unequipped and newly acquired wheels without altering positions or price quotes',()=>{
  const s=ready(),spare=createWheel('spare','add-frame');s.wheels.push(spare)
  const quotes=createInventoryQuotes(),before=quotes(s,spare,'wheel'),base=s.wheels.map(w=>wheelCapacity(w,s))
  const bought=transact(s,{type:'buy-global',upgradeId:jumbo,mode:1})
  expect(bought.wheels.map(w=>wheelCapacity(w,bought))).toEqual(base.map(n=>n+1))
  expect(bought.wheels).toEqual(s.wheels);expect(wheelCapacity(createWheel('future','multiply-frame'),bought)).toBe(7)
  expect(quotes({...bought,muffins:s.muffins},spare,'wheel')).toBe(before)
  expect(scrapValue(bought,'wheel','spare')).toBe('3')
 })
 it('enforces the increased budget in both drag previews and authoritative replacements, including save validation',()=>{
  const s=ready();s.slots[4].baseValue='100'
  const item={kind:'slot' as const,id:'s5'},target={wheelId:'main',position:0}
  expect(planBuildDrop(s,item,target).problem).toBe('Not enough capacity.')
  const bought=transact(s,{type:'buy-global',upgradeId:jumbo,mode:1}),plan=planBuildDrop(bought,item,target)
  expect(plan.problem).toBeNull();const mounted=transact(bought,plan.action!)
  expect(usedCapacity(mounted,mounted.wheels[0])).toBe(5);expect(decodeSave(encodeSave(mounted))).toEqual(mounted)
  expect(()=>encodeSave({...mounted,upgrades:{...mounted.upgrades,[jumbo]:0}})).toThrow('capacity')
  expect(()=>encodeSave({...bought,upgrades:{...bought.upgrades,[jumbo]:51}})).toThrow('upgrade levels')
 })
 it('checks both sides of mounted swaps using the bonus',()=>{
  const s=fullBuild();s.prestige.feeds=1;s.muffins=s.lifetimeMuffins='100';s.slots.find(slot=>slot.id==='s7')!.baseValue='100'
  const item={kind:'slot' as const,id:'s6',from:{wheelId:'add',position:0}},target={wheelId:'multiply',position:0}
  expect(planBuildDrop(s,item,target).problem).toBe('Not enough capacity.')
  const bought=transact(s,{type:'buy-global',upgradeId:jumbo,mode:1}),plan=planBuildDrop(bought,item,target)
  expect(plan.problem).toBeNull();const moved=transact(bought,plan.action!)
  expect(moved.wheels[1].slots[0]).toBe('s7');expect(decodeSave(encodeSave(moved))).toEqual(moved)
 })
 it('retains purchased capacity and actual spending on newly created feed wheels',()=>{
  const s=ready();s.muffins=s.lifetimeMuffins='1100';s.prestige.feeds=3;s.prestige.earned={pies:'1e+30',rotations:'1e+30',scraps:'1e+30',muffins:'0'}
  const bought=transact(s,{type:'buy-global',upgradeId:jumbo,mode:10}),fed=feedProgress(bought,1000,()=>.3)
  expect(fed.upgrades[jumbo]).toBe(2);expect(fed.upgradeSpending[jumbo]).toEqual({muffins:'1100'})
  expect(fed.wheels.map(w=>wheelCapacity(w,fed))).toEqual([6,7,8]);expect(decodeSave(encodeSave(fed))).toEqual(fed)
 })
 it('leaves already accepted spin outcomes unchanged when purchased during a spin',()=>{
  const pending=acceptSpin(ready(),0,()=>.3),before=structuredClone(pending.pending)
  const bought=transact(pending,{type:'buy-global',upgradeId:jumbo,mode:1}),reloaded=decodeSave(encodeSave(bought))
  expect(reloaded.pending).toEqual(before)
  const settled=settleSpin(reloaded,before!.durationMs)
  expect(settled.last).toEqual(before);expect(settled.pies).toBe(before!.pies.value)
 })
 it('shows the flavor effect and increased capacity in Monster, Build and wheel-list markup',()=>{
  const s=transact(ready(),{type:'buy-global',upgradeId:jumbo,mode:1})
  const flavors=renderToStaticMarkup(<UiSessionContext.Provider value={createUiSession({muffinTab:'Flavors'})}><MuffinMonster state={s} disabled={false} action={()=>{}} feed={()=>{}}/></UiSessionContext.Provider>)
  expect(flavors).toContain('Jumbo Muffin: 1');expect(flavors).toContain('Woah, that&#x27;s gotta be like 3 stories tall.');expect(flavors).toContain('+1 Capacity on All Wheels')
  expect(upgradeCurrentEffect(s,jumbo)).toBe('+1 Capacity on All Wheels')
  expect(renderToStaticMarkup(<BuildEditor state={s} disabled={false} action={()=>{}} openItem={()=>{}} selection={{kind:'slot',id:'s1'}}/>)).toContain('Capacity: 4 / 5')
  expect(renderToStaticMarkup(<WheelList state={s} selectedId={null} onSelect={()=>{}}/>)).toContain('Capacity 4/5')
 })
})
