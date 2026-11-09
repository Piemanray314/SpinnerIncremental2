import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {freshState} from '../src/game/engine'
import {UPGRADE} from '../src/content/upgradeIds'
import {Inventory} from '../src/ui/Inventory'
import {BuildEditor} from '../src/ui/BuildEditor'
import {createUiSession,UiSessionContext} from '../src/ui/uiSession'
import {defaultFilters} from '../src/ui/itemFilters'

describe('shared Inventory and Build value mode',()=>{
 it('refreshes values, exact tooltips and Value sorting across repeated cached mode changes',()=>{
  const state=freshState();state.guide.step=12;state.upgrades[UPGRADE.economicBoom]=2;state.wheels[0].level=3
  for(const slot of state.slots){slot.definitionId='rotation';slot.baseValue='20'}
  state.slots.find(slot=>slot.id==='s5')!.baseValue='30'
  const before=structuredClone(state),memory=createUiSession({'Inventory:slot':{...defaultFilters(),sort:'Value'}})
  for(const mode of ['base','effective','base','effective'] as const){
   memory.write('itemValues',mode)
   const html=renderToStaticMarkup(<UiSessionContext.Provider value={memory}><Inventory state={state} disabled={false} action={()=>{}} selection={{kind:'slot',id:'s1'}} select={()=>{}}/></UiSessionContext.Provider>)
   expect(html).toContain('aria-label="Toggle Slot Values" aria-pressed="'+(mode==='effective')+'"')
   expect(html).toContain('Values: '+(mode==='base'?'Base':'Boosted'))
   expect(html).toContain('title="+'+(mode==='base'?'20':'70')+' rotations"')
   const first=html.indexOf('data-testid="slot-row-s1"'),other=html.indexOf('data-testid="slot-row-s5"')
   expect(first).toBeGreaterThan(-1);expect(other).toBeGreaterThan(-1)
   expect(first<other).toBe(mode==='base')
   const build=renderToStaticMarkup(<UiSessionContext.Provider value={memory}><BuildEditor state={state} disabled={false} action={()=>{}} openItem={()=>{}}/></UiSessionContext.Provider>)
   expect(build).toContain('Slot Values: '+(mode==='base'?'Base':'After Multipliers'))
   expect(build).toContain('>'+(mode==='base'?'20':'70')+'</text>')
  }
  expect(state).toEqual(before)
 })
 it('defaults to Boosted in a fresh session',()=>{
  const html=renderToStaticMarkup(<UiSessionContext.Provider value={createUiSession()}><Inventory state={freshState()} disabled={false} action={()=>{}} selection={null} select={()=>{}}/></UiSessionContext.Provider>)
  expect(html).toContain('Values: Boosted')
  expect(html).toContain('aria-label="Toggle Slot Values" aria-pressed="true"')
 })
})
