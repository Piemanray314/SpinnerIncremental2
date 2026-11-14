import {factorCalculation} from '../src/presentation/factorCalculation'
import {leaf} from '../src/game/trace'
import type {Trace} from '../src/game/types'
import {compactTrace} from './fixtures/traces'
import { UPGRADE } from '../src/content/upgradeIds'
import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { acceptSpin, freshState, settleSpin } from '../src/game/engine'
import { categoryOf, findTrace, selectedTrace, selectionFor } from '../src/game/explanation'
import { slotCalculation } from '../src/game/trace'
import { expression } from '../src/presentation/calculations'
import { fullBuild , payingRandom } from './fixtures/build'
import { Breakdown } from '../src/ui/Breakdown'
import { Glossary } from '../src/ui/Glossary'
import { Inventory } from '../src/ui/Inventory'

describe('grouped explanations and progressive glossary', () => {
  it('derives nonzero current and retained combo coefficients without altering accepted factors',()=>{
    const spin=acceptSpin(fullBuild(),0,payingRandom()).pending!;spin.comboUpgrades!.strongo=3
    for(const [version,value]of [[8,'1.4'],[9,'0.4'],[20,'0.4']] as const){
      const accepted={...spin,calculationVersion:version},trace=leaf(value,'Coefficient','all','pies','factor','global','combo.coefficient')
      const formula=factorCalculation(accepted,trace);expect(formula?.op).toBe('add');expect(formula?.value).toBe(value)
    }
  })
  it('reads semantic terms without regrouping independent flats or scales', () => {
    const s = fullBuild()
    s.slots[1].level = 6; s.upgrades[UPGRADE.tastyPies] = 3; s.upgrades[UPGRADE.scrumptiousPies] = 1; s.upgrades[UPGRADE.economicBoom] = 2
    const spin = acceptSpin(s, 0, payingRandom()).pending!, before = structuredClone(spin)
    const trace = spin.landings[0].calculation
    expect(findTrace(trace, t => t.term === 'slot.intrinsic')?.value).toBe('18')
    expect(findTrace(trace, t => t.term === 'slot.individualFlat')).toBeUndefined()
    expect(findTrace(trace, t => t.term === 'slot.tastyFlat')?.value).toBe('3')
    expect(trace.value).toBe('117.6') // (3 × floor(6 × 1.05^1.55) + 3) × 2 × 1.4 × 2
    expect(expression(compactTrace(trace))).toBe('((((18 + 3) × 2) × 1.4) × 2)')
    expect(spin).toEqual(before)
  })
  it('removes neutral operations from a readable expression while retaining its value', () => {
    const s = freshState(), trace = slotCalculation(s.slots[0], 1, s.upgrades)
    const compact = compactTrace(trace)
    expect(compact.value).toBe(trace.value)
    expect(expression(compact)).toBe('(1 × 2)')
    expect(compact.unit).toBe('pies')
    const empty = acceptSpin(s, 0, payingRandom()).pending!
    expect(compactTrace(empty.globalMultiplier).value).toBe('1')
  })
  it('shows category-level buttons without per-upgrade names, identity terms, or trailing symbols', () => {
    const s = settleSpin(acceptSpin(fullBuild(), 0, payingRandom()), 3000)
    const html = renderToStaticMarkup(createElement(Breakdown, { spin: s.last }))
    expect(html).toContain('Expand Basic Wheel: Upgrades')
    expect(html).not.toContain('Expand Basic Wheel: Flat')
    expect(html).not.toContain('Expand Global')
    expect(html).not.toContain('▸'); expect(html).not.toContain('factor'); expect(html).not.toContain('Bonus')
    expect(html).not.toContain('Individual Level')
    expect(html).toContain('26.47008')
    expect(html.replace(/<[^>]*>/g, '').replace(/\s/g, '')).toContain('(((3×2)+3.36)×2.828)=26pies')
  })
  it('reveals support/build and multiplication glossary content with their respective unlocks', () => {
    const s = freshState()
    const render = () => renderToStaticMarkup(createElement(Glossary, { state: s }))
    expect(render()).not.toContain('>Build</strong>'); expect(render()).not.toContain('Types of Modifiers')
    s.upgrades[UPGRADE.anotherOne] = 1
    expect(render()).toContain('>Build</strong>')
    // No modifier objects are supplied by the current content.
    expect(render()).not.toContain('Types of Modifiers')
  })
  it('keeps a final global scale outside a chain ending in addition', () => {
    const state = fullBuild(); state.loadout.supportWheelIds = ['add']
    const samples = [0.3, 0, 0.05, 0.3]; let index = 0
    const spin = acceptSpin(state, 0, () => samples[index++]).pending!
    expect(spin.pies.value).toBe('18.72')
    const text = renderToStaticMarkup(createElement(Breakdown, { spin })).replace(/<[^>]*>/g, '').replace(/\s/g, '')
    expect(text).toContain('(((3×2)+3.36)×2)=19pies')
  })
  it('uses semantic identifiers rather than labels or fixed child indexes', () => {
    const spin = acceptSpin(fullBuild(), 0, payingRandom()).pending!
    const base = findTrace(spin.pies, t => t.term === 'slot.intrinsic')!
    const key = selectionFor(spin, base)
    const rename = (trace: typeof base) => { trace.label = 'A misleading arbitrary label'; trace.children.forEach(rename) }
    rename(spin.pies); rename(spin.rotations); spin.landings.forEach(l => rename(l.calculation))
    expect(categoryOf(base)).toBe('base')
    expect(selectedTrace(spin, key)?.value).toBe('3')
    expect(selectedTrace(spin, { scope: 'reward', term: 'travel.rotations' })?.value).toBe('9.908333333333333333333333333333333333333')
    spin.rotations.children=[...spin.rotations.children].reverse() as [Trace,Trace] // Isolated rendering fixture, never paid/saved.
    expect(selectedTrace(spin, { scope: 'reward', term: 'travel.rotations' })?.value).toBe('9.908333333333333333333333333333333333333')
    const html = renderToStaticMarkup(createElement(Breakdown, { spin }))
    expect(html).not.toContain('misleading'); expect(html).toContain('Expand Wheel Travel')
  })
  it('renders the unreachable higher-tier boundary fixture as manual Prestige with Buy Max stopped', () => {
    const state = freshState(); state.slots[0].tier = 2; state.slots[0].level = 100
    state.rotations = state.lifetimeRotations = '10000'; state.pies = state.lifetimePies = '1e+100'
    const html = renderToStaticMarkup(createElement(Inventory, { state, disabled: false, action: () => {}, selection: { kind: 'slot', id: 's1' }, select: () => {} }))
    expect(html).toContain('Prestige</span>'); expect(html).toContain('10,000 rotations')
    expect(html).toContain('Level 100 → 101'); expect(html).toContain('aria-valuemax="200"')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*><span class="purchase-label">Buy Max<\/span>/)
    expect(html).not.toContain('>Upgrade<')
  })
})
