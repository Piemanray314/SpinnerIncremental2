import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {freshState,transact,acceptSpin} from '../src/game/engine'
import {createWheel,wheelDefinition} from '../src/game/entities'
import {UPGRADE} from '../src/content/upgradeIds'
import {scrapUnlocked} from '../src/game/scrapping'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {defaultFilters,wheelFilter} from '../src/ui/itemFilters'
import {UiSessionContext,createUiSession} from '../src/ui/uiSession'
import {WheelList} from '../src/ui/WheelList'
import {Inventory} from '../src/ui/Inventory'
import {ScrapFilteredDialog} from '../src/ui/ScrapFilteredDialog'

function fixture(){const s=freshState();s.guide.step=17;s.prestige.feeds=8;s.wheels.push(createWheel('green','add-frame'),createWheel('blue','multiply-frame'));return s}
describe('wheel collection colors and scrapping',()=>{
 it('filters frame colors together with placement, type and ratings',()=>{
  const s=fixture();s.wheels[1].quality=2;s.wheels[1].purity=3
  const f={...defaultFilters(),color:wheelDefinition(s.wheels[1]).color,placement:'Available' as const,type:'Support' as const,quality:2,purity:3}
  expect(s.wheels.filter(wheelFilter(s,f)).map(w=>w.id)).toEqual(['green'])
  expect(s.wheels.filter(wheelFilter(s,{...f,placement:'Equipped'}))).toEqual([])
  expect(s.wheels.filter(wheelFilter(s,{...f,color:wheelDefinition(s.wheels[2]).color}))).toEqual([])
 })
 it('renders shared wheel color controls and remembers independent Inventory/Build filters',()=>{
  const s=fixture(),session=createUiSession({'Inventory:wheel':{...defaultFilters(),color:'#77a186'},'Build:wheel':{...defaultFilters(),color:'#73a6c5'}})
  const render=(context:'Inventory'|'Build')=>renderToStaticMarkup(<UiSessionContext.Provider value={session}><WheelList state={s} selectedId={null} onSelect={()=>{}} notificationContext={context}/></UiSessionContext.Provider>)
  expect(render('Inventory')).toContain('Filter Wheel Color Green');expect(render('Inventory')).toContain('wheel-row-green');expect(render('Inventory')).not.toContain('wheel-row-blue')
  expect(render('Build')).toContain('wheel-row-blue');expect(render('Build')).not.toContain('wheel-row-green')
 })
 it('requires Wheelcha for both disposal paths even with four wheels or the old unlock flag',()=>{
  const s=fixture();s.wheels.push(createWheel('fourth','add-frame'));s.prestige.feeds=7;s.wheelScrapUnlocked=true
  const before=structuredClone(s);expect(scrapUnlocked(s,'wheel')).toBe(false)
  expect(()=>transact(s,{type:'scrap',kind:'wheel',id:'green',confirmedCount:s.wheels.length})).toThrow('Unlock Wheelcha')
  expect(()=>transact(s,{type:'scrap-filtered',kind:'wheel',ids:['green'],confirmedCount:s.wheels.length})).toThrow('Unlock Wheelcha');expect(s).toEqual(before)
  s.prestige.feeds=8;expect(scrapUnlocked(s,'wheel')).toBe(true)
  expect(transact(s,{type:'scrap',kind:'wheel',id:'green',confirmedCount:s.wheels.length}).wheels.some(w=>w.id==='green')).toBe(false)
 })
 it('scraps exact inactive wheels atomically, preserving fractional rewards, slots and save roundtrips',()=>{
  const s=fixture();s.upgrades[UPGRADE.jumboMuffin]=3;s.upgrades[UPGRADE.blueberryMuffin]=2
  s.notifications.inventoryWheels=['green','blue'];s.notifications.buildWheels=['blue']
  const before=structuredClone(s),next=transact(s,{type:'scrap-filtered',kind:'wheel',ids:['green','blue'],confirmedCount:s.wheels.length})
  expect(next.wheels.map(w=>w.id)).toEqual(['main']);expect(next.scraps).toBe('12.5');expect(next.lifetimeScraps).toBe('12.5');expect(next.prestige.earned.scraps).toBe('12.5')
  expect(next.revision).toBe(s.revision+1);expect(next.slots).toEqual(s.slots);expect(next.inventory).toEqual(s.inventory);expect(next.notifications.inventoryWheels).toEqual([]);expect(next.notifications.buildWheels).toEqual([]);expect(s).toEqual(before)
  expect(decodeSave(encodeSave(next))).toEqual(next)
 })
 it('rejects active, missing, repeated and stale confirmed selections without partial disposal',()=>{
  const s=fixture(),before=structuredClone(s)
  for(const ids of [['green','main'],['green','missing'],['green','green'],[]])expect(()=>transact(s,{type:'scrap-filtered',kind:'wheel',ids,confirmedCount:s.wheels.length})).toThrow()
  expect(()=>transact(s,{type:'scrap-filtered',kind:'wheel',ids:['green'],confirmedCount:s.wheels.length-1})).toThrow('Confirm')
  expect(s).toEqual(before);s.confirmScrapping=false;expect(transact(s,{type:'scrap-filtered',kind:'wheel',ids:['green']}).wheels.some(w=>w.id==='green')).toBe(false)
 })
 it('allows inactive disposal during an accepted spin and protects the active loadout',()=>{
  const s=acceptSpin(fixture(),1000,()=>.3),next=transact(s,{type:'scrap-filtered',kind:'wheel',ids:['blue'],confirmedCount:s.wheels.length})
  expect(next.pending).toEqual(s.pending);expect(next.loadout).toEqual(s.loadout)
  expect(()=>transact(s,{type:'scrap-filtered',kind:'wheel',ids:['main'],confirmedCount:s.wheels.length})).toThrow('Finish the spin')
 })
 it('shows the wheel controls only after Wheelcha and uses wheel-specific confirmation copy',()=>{
  const s=fixture(),render=()=>renderToStaticMarkup(<Inventory state={s} disabled={false} action={()=>{}} select={()=>{}} selection={{kind:'wheel',id:''}}/>)
  expect(render()).toContain('Scrap Filtered');expect(render()).toContain('Filter Wheel Color Brown');s.prestige.feeds=7;expect(render()).not.toContain('Scrap Filtered')
  const html=renderToStaticMarkup(<ScrapFilteredDialog kind="wheel" names={['Basic Support']} disabled={false} problem={null} cancel={()=>{}} confirm={()=>{}}/>);expect(html).toContain('following wheels');expect(html).toContain('Basic Support')
 })
})
