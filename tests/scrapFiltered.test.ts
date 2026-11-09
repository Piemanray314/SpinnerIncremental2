import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {createElement} from 'react'
import {freshState,transact} from '../src/game/engine'
import {createSlot,slotType} from '../src/game/entities'
import {UPGRADE} from '../src/content/upgradeIds'
import {scrapValue} from '../src/game/scrapping'
import {plus} from '../src/game/numbers'
import {encodeSave,decodeSave} from '../src/persistence/codec'
import {matchesSlotFilters,defaultFilters} from '../src/ui/itemFilters'
import {ScrapFilteredDialog} from '../src/ui/ScrapFilteredDialog'
const ready=()=>{const s=freshState();s.upgrades[UPGRADE.spinningForSlots]=1;s.slotcha.giftGranted=true;for(let i=6;i<=9;i++){const slot=createSlot('s'+i,i===9?'add2':'pie1');slot.color=i===8?'blue':'red';s.slots.push(slot);s.inventory.push(slot.id)}s.nextSlot=10;return s}
describe('filtered slot disposal',()=>{
 it('scraps only matching unequipped slots in one revision and credits all rewards once',()=>{
  const s=ready();s.upgrades[UPGRADE.blueberryMuffin]=2
  s.notifications.inventorySlots=['s6','s7','s8'];s.notifications.buildSlots=['s6','s7','s8']
  const filters={...defaultFilters(),color:'red' as const,subtype:'pies' as const}
  const ids=s.slots.filter(slot=>s.inventory.includes(slot.id)&&matchesSlotFilters(s,slot,filters)).map(slot=>slot.id)
  expect(ids).toEqual(['s6','s7'])
  const earned=ids.reduce((sum,id)=>plus(sum,scrapValue(s,'slot',id)),'0'),before=structuredClone(s)
  const done=transact(s,{type:'scrap-filtered',ids})
  expect(done.revision).toBe(s.revision+1);expect(done.scraps).toBe(earned);expect(done.lifetimeScraps).toBe(earned);expect(done.prestige.earned.scraps).toBe(earned)
  expect(done.slots.map(slot=>slot.id)).toEqual(s.slots.filter(slot=>!ids.includes(slot.id)).map(slot=>slot.id))
  expect(done.notifications.inventorySlots).toEqual(['s8']);expect(done.notifications.buildSlots).toEqual(['s8']);expect(done.nextSlot).toBe(s.nextSlot)
  expect(s).toEqual(before);expect(decodeSave(encodeSave(done))).toEqual(done)
  expect(()=>transact(done,{type:'scrap-filtered',ids})).toThrow()
 })
 it('rejects invalid or stale batches atomically, including equipped slots',()=>{
  const s=ready(),before=structuredClone(s)
  for(const ids of [[],['s6','s6'],['s6','s999'],['s6','s1']])expect(()=>transact(s,{type:'scrap-filtered',ids})).toThrow()
  expect(s).toEqual(before)
  s.upgrades[UPGRADE.spinningForSlots]=0
  expect(()=>transact(s,{type:'scrap-filtered',ids:['s6']})).toThrow('Unlock Slotcha')
 })
 it('keeps the final Resource slot while disposing all other available matches',()=>{
  const s=ready();s.wheels.forEach(w=>{s.inventory.push(...w.slots.filter((id):id is string=>!!id));w.slots=w.slots.map(()=>null)})
  const done=transact(s,{type:'scrap-filtered',ids:[...s.inventory]})
  expect(done.slots).toHaveLength(1);expect(slotType(done.slots[0])).toBe('Resource')
  expect(decodeSave(encodeSave(done))).toEqual(done)
 })
 it('shows the requested confirmation copy and Yes/No controls',()=>{
  const html=renderToStaticMarkup(createElement(ScrapFilteredDialog,{disabled:false,problem:null,cancel:()=>{},confirm:()=>{}}))
  expect(html).toContain('Are you sure you want to scrap all?');expect(html).toContain('This will scrap all currently filtered items that are not currently equipped.')
  expect(html).toContain('>Yes</button>');expect(html).toContain('>No</button>');expect(html).toContain('scrap-filtered-dialog')
 })
})
