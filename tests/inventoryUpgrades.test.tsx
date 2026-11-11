import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Inventory } from '../src/ui/Inventory'
import { freshState, transact } from '../src/game/engine'
import { encodeSave } from '../src/persistence/codec'
import {UiSessionContext,createUiSession} from '../src/ui/uiSession'
import { fullBuild } from './fixtures/build'

const text = (html: string) => html.replace(/<[^>]*>/g, '')
describe('Inventory upgrade quotes and effect previews', () => {
  it('shows the cumulative max slot price and effect matching the actual purchase without mutating the previewed save', () => {
    const state = freshState(); state.pies = state.lifetimePies = '11'
    const before = encodeSave(state)
    const html = renderToStaticMarkup(<Inventory state={state} disabled={false} action={() => {}} selection={{ kind: 'slot', id: 's1' }} select={() => {}} />)
    expect(text(html)).toContain('Buy 12 piesLevel 1 → 2+1 pie → +2 pies')
    expect(text(html)).toContain('Buy Max (3)10 piesLevel 1 → 4+1 pie → +4 pies') // Target-level costs 2 + 3 + 5.
    expect(encodeSave(state)).toEqual(before)
    const bought = transact(state, { type: 'upgrade-slot', slotId: 's1', mode: 'max' })
    expect(bought.pies).toBe('1'); expect(bought.slots[0].level).toBe(4)
  })
  it('previews resource, addition and multiplication through the actual base-mode Inventory path',()=>{
    for(const [id,level,expected] of [['s2',3,'+12 pies'],['s2',4,'+15 pies'],['s6',1,'+2.8 items'],['s7',1,'×2.04 items']] as const){
      const state=fullBuild();state.pies=state.lifetimePies='1e+100';state.slots.find(slot=>slot.id===id)!.level=level
      const before=encodeSave(state),memory=createUiSession({itemValues:'base'})
      const html=renderToStaticMarkup(<UiSessionContext.Provider value={memory}><Inventory state={state} disabled={false} action={()=>{}} selection={{kind:'slot',id}} select={()=>{}}/></UiSessionContext.Provider>)
      expect(text(html)).toContain(expected);expect(encodeSave(state)).toEqual(before)
    }
  })
  it('shows the cumulative max wheel price, exponential effect and critical chance matching the bought levels', () => {
    const state = freshState(); state.guide.step = 10; state.rotations = state.lifetimeRotations = '1500'
    const before = encodeSave(state)
    const html = renderToStaticMarkup(<Inventory state={state} disabled={false} action={() => {}} selection={{ kind: 'wheel', id: 'main' }} select={() => {}} />)
    expect(text(html)).toContain('Buy 1400 rotationsLevel 0 → 1×1 → ×2 to Pies / ×1 → ×1.5 to Non-Pie ResourcesCapacity: 4 → 5Critical Chance: 0% → 1%')
    expect(text(html)).toContain('Buy Max (2)1,500 rotationsLevel 0 → 2×1 → ×4 to Pies / ×1 → ×2 to Non-Pie ResourcesCapacity: 4 → 6Critical Chance: 0% → 2%')
    expect(encodeSave(state)).toEqual(before)
    const bought = transact(state, { type: 'upgrade-wheel', wheelId: 'main', mode: 'max' })
    expect(bought.rotations).toBe('0'); expect(bought.wheels[0].level).toBe(2)
  })
})
