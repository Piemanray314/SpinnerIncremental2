import {describe,it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {IDBFactory} from 'fake-indexeddb'
import {freshState,acceptSpin} from '../src/game/engine'
import {acceptSlotcha,settleSlotcha} from '../src/game/slotcha'
import {UPGRADE} from '../src/content/upgradeIds'
import {selectionFor,selectedTrace,findTrace} from '../src/game/explanation'
import {factorCalculation} from '../src/presentation/factorCalculation'
import {expression} from '../src/presentation/calculations'
import {UiSessionContext,createUiSession} from '../src/ui/uiSession'
import {Shop} from '../src/ui/Shop'
import {MuffinMonster} from '../src/ui/MuffinMonster'
import {Automation} from '../src/ui/Automation'
import {Glossary} from '../src/ui/Glossary'
import {Slotcha} from '../src/ui/Slotcha'
import {SaveRepository} from '../src/persistence/repository'
import {GameController} from '../src/runtime/controller'
import type {GameState,Trace} from '../src/game/types'
const noop=()=>{}
const ready=()=>{const s=freshState();s.guide={step:17,welcomeDismissed:true};s.prestige.feeds=20;s.upgrades[UPGRADE.spinningForSlots]=1;s.slotcha.giftGranted=true;return s}
describe('navigation preferences and exact breakdown selection',()=>{
 it('restores remembered subtabs and independent Buy X modes while honoring unlocks',()=>{
  const s=ready(),memory=createUiSession({shopCategory:'Wheels',shopBuyMode:100,muffinTab:'Flavors',muffinBuyMode:10,automationTab:'Auto-equip',glossaryTab:'wheels'})
  const html=renderToStaticMarkup(<UiSessionContext.Provider value={memory}><Shop state={s} disabled={false} action={noop} openInventory={noop}/><MuffinMonster state={s} disabled={false} action={noop} feed={noop}/><Automation state={s} disabled={false} action={noop}/><Glossary state={s}/></UiSessionContext.Provider>)
  expect(html).toContain('aria-label="Wheels Upgrades"');expect(html).toContain('Buy 100');expect(html).toContain('Buy 10');expect(html).toContain('aria-label="Flavors"');expect(html).toContain('aria-label="Auto-equip"');expect(html).toContain('<h2>Wheels</h2>')
  s.prestige.feeds=0;const locked=renderToStaticMarkup(<UiSessionContext.Provider value={memory}><MuffinMonster state={s} disabled={false} action={noop} feed={noop}/><Automation state={s} disabled={false} action={noop}/></UiSessionContext.Provider>);expect(locked).toContain('aria-label="Feed"');expect(locked).toContain('aria-label="Autobuyer"')
 })
 it('selects exact factors across repeated literal terms, sources, and currencies',()=>{
  const s=ready();s.upgrades[UPGRADE.regularMuffin]=2;s.upgrades[UPGRADE.raisinMuffin]=31;s.upgrades[UPGRADE.chocolateMuffin]=3
  const spin=acceptSpin(s,1000,()=>.3).pending!,before=structuredClone(spin),nodes:Trace[]=[]
  const visit=(trace:Trace)=>{if(trace.term==='literal')nodes.push(trace);trace.children.forEach(visit)};visit(spin.pies);visit(spin.rotations)
  for(const node of nodes)expect(selectedTrace(spin,selectionFor(spin,node))).toBe(node)
  const pieFactor=findTrace(spin.pies,t=>t.source==='feeding'&&t.unit==='factor')!,rotationFactor=findTrace(spin.rotations,t=>t.source==='feeding'&&t.unit==='factor')!
  expect(pieFactor.value).toBe('441');expect(rotationFactor.value).toBe('21');expect(selectedTrace(spin,selectionFor(spin,rotationFactor))).toBe(rotationFactor)
  expect(expression(factorCalculation(spin,rotationFactor)!)).toBe('(20 + 1)');expect(expression(factorCalculation(spin,pieFactor)!)).toBe('((20 + 1) ^ 2)')
  const raisin=findTrace(spin.pies,t=>t.unit==='factor'&&t.source==='muffins'&&t.value==='1.031')!
  expect(expression(factorCalculation(spin,raisin)!)).toBe('(1 + (0.001 × 31))');expect(spin).toEqual(before)
 })
 it('shows claim navigation only for an unclaimed slot',()=>{
  const s=settleSlotcha(acceptSlotcha(ready(),1000,()=>.3),16000),view={state:s,mode:'active' as const,busy:false,message:'',saved:true,canRecover:false,showResult:false,feedback:null,diagnostics:[]}
  const render=()=>renderToStaticMarkup(<Slotcha view={view} elapsed={()=>0} rollSlot={noop} reduced={false} claimAndOpen={noop}/>);expect(render()).toContain('Claim and Upgrade');expect(render()).toContain('Claim and Equip');s.slotcha.offer=null;expect(render()).not.toContain('Claim and Equip')
 })
 it('returns the claimed ID only after a successful durable claim and never on duplicate or failed writes',async()=>{
  class Failing extends SaveRepository{fail=false;override async save(state:GameState,revision:number|null){if(this.fail)throw Error('Disk fixture');return super.save(state,revision)}}
  const repo=new Failing(new IDBFactory(),'claim-navigation'),s=settleSlotcha(acceptSlotcha(ready(),1000,()=>.3),16000);await repo.save(s,null)
  const game=new GameController(repo,{mono:()=>0,wall:()=>20000},()=>.3);await game.activate();repo.fail=true;expect(await game.chooseSlot('claim')).toBeUndefined();expect(game.getSnapshot().state!.slotcha.offer).not.toBeNull()
  repo.fail=false;await game.activate();const id=await game.chooseSlot('claim');expect(id).toBe('s'+s.nextSlot);expect(game.getSnapshot().state!.inventory).toContain(id);expect(await game.chooseSlot('claim')).toBeUndefined();repo.close()
 })
})
