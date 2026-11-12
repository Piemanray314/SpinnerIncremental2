import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {slotTypeMark} from '../src/presentation/slotMarks'
import {ItemIcon} from '../src/ui/ItemIcon'
import {ItemThumbnail} from '../src/ui/ItemThumbnail'
import {SlotList} from '../src/ui/SlotList'
import {WheelView} from '../src/ui/WheelView'
import {UiSessionContext,createUiSession} from '../src/ui/uiSession'
import {defaultFilters} from '../src/ui/itemFilters'
import {SLOT_COLORS} from '../src/content/slotColors'
import {freshState,acceptSpin} from '../src/game/engine'
import {createSlot} from '../src/game/entities'
import {fullBuild} from './fixtures/build'
const count=(html:string,mark:string)=>(html.match(new RegExp('data-slot-mark="'+mark.replace('+','\\+')+'"','g'))??[]).length
const rotation={type:'resource',currency:'rotations',value:'.1'}as const
const marks=['R','S','+','×']as const
function state(){const s=fullBuild(),slot=createSlot('s8','rotation'),scrap=createSlot('s9','scrap');slot.name='Any Name';scrap.name='Any Other Name';s.slots.push(slot,scrap);s.inventory.push(slot.id,'s2');s.wheels[0].slots[1]=scrap.id;s.nextSlot=10;return s}
describe('type-driven slot marks',()=>{
 it('marks rotations/scraps/addition/multiplication, leaving pies, empty and future modifiers unmarked',()=>{
  expect(slotTypeMark(rotation)).toBe('R');expect(slotTypeMark({type:'add',target:'main',value:'2'})).toBe('+');expect(slotTypeMark({type:'multiply',target:'main',value:'2'})).toBe('×')
  expect(slotTypeMark({type:'resource',currency:'scraps',value:'.015'})).toBe('S')
  expect(slotTypeMark({type:'resource',currency:'pies',value:'2'})).toBeNull();expect(slotTypeMark({type:'modifier',value:'1'})).toBeNull();expect(slotTypeMark(null)).toBeNull()
 })
 it('keeps centered icon marks above the shape, retains metadata and gives black slots light ink',()=>{
  const html=renderToStaticMarkup(<ItemThumbnail effect={rotation} color={SLOT_COLORS.black} tier={1} quality={20} purity={20} />)
  expect(html).toContain('x="50" y="48"');expect(html.indexOf('<path')).toBeLessThan(html.indexOf('data-slot-mark'));expect(html).toContain('--slot-ink:#f4eee2');for(const label of ['T1','Q20','P20'])expect(html).toContain(label)
  expect(renderToStaticMarkup(<ItemIcon wheel color="gray" mark="R" />)).not.toContain('data-slot-mark')
 })
 it('renders each mark in both List/Grid collections for Inventory and Build without changing state',()=>{
  const s=state(),before=structuredClone(s)
  for(const context of ['Inventory','Build']as const)for(const view of ['List','Grid']as const){const session=createUiSession({[context+':slot']:{...defaultFilters(),view}});const html=renderToStaticMarkup(<UiSessionContext.Provider value={session}><SlotList state={s} selectedId="s8" notificationContext={context} onSelect={()=>{}} /></UiSessionContext.Provider>);for(const mark of marks)expect(count(html,mark)).toBe(1)}
  expect(s).toEqual(before)
 })
 it('draws marks only on occupied Play/Build sectors, outside the hub and separate from numeric values',()=>{
  const s=state();s.slots[0].definitionId='rotation'
  for(const editor of [false,true]){const html=s.wheels.map(wheel=>renderToStaticMarkup(<WheelView state={s} wheel={wheel} editor={editor} />)).join('');for(const mark of marks)expect(count(html,mark)).toBe(1);expect(html).toContain('wheel-slot-mark');expect(html).toContain('slot-label')}
  const empty=freshState();empty.wheels[0].slots.fill(null);expect(renderToStaticMarkup(<WheelView state={empty} wheel={empty.wheels[0]} editor />)).not.toContain('data-slot-mark')
 })
 it('uses an accepted landing’s frozen effect if the current definition changes',()=>{
  const s=freshState();s.slots[0].definitionId='rotation';const accepted=acceptSpin(s,1000,()=>.05);accepted.slots[0].definitionId='pie1'
  expect(count(renderToStaticMarkup(<WheelView state={accepted} wheel={accepted.wheels[0]} />),'R')).toBe(1)
 })
})
