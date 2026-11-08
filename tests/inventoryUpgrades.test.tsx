import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { Inventory } from '../src/ui/Inventory'
import { freshState, transact } from '../src/game/engine'
import { encodeSave } from '../src/persistence/codec'
import { slotEffectAtLevel } from '../src/presentation/upgradePreview'
import { fullBuild } from './fixtures/build'

const text = (html: string) => html.replace(/<[^>]*>/g, '')
describe('Inventory upgrade quotes and effect previews', () => {
  it('shows the cumulative max slot price and effect matching the actual purchase without mutating the previewed save', () => {
    const state = freshState(); state.pies = state.lifetimePies = '11'
    const before = encodeSave(state)
    const html = renderToStaticMarkup(<Inventory state={state} disabled={false} action={() => {}} selection={{ kind: 'slot', id: 's1' }} select={() => {}} />)
    expect(text(html)).toContain('Buy 11 pieLevel 1 → 2+1 pie → +2 pies')
    expect(text(html)).toContain('Buy Max (4)11 piesLevel 1 → 5+1 pie → +5 pies') // 1 + 2 + 3 + 5.
    expect(encodeSave(state)).toEqual(before)
    const bought = transact(state, { type: 'upgrade-slot', slotId: 's1', mode: 'max' })
    expect(bought.pies).toBe('0'); expect(bought.slots[0].level).toBe(5)
  })
  it('previews resource, addition and multiplication levels using their existing calculations', () => {
    const state = fullBuild(), before = structuredClone(state)
    expect(slotEffectAtLevel(state, 's2', 4)).toBe('+12 pies')
    expect(slotEffectAtLevel(state, 's2', 5)).toBe('+15 pies')
    expect(slotEffectAtLevel(state, 's6', 2)).toBe('+2.8 items')
    expect(slotEffectAtLevel(state, 's7', 2)).toBe('×2.04 items')
    expect(state).toEqual(before)
  })
  it('shows the cumulative max wheel price, exponential effect and critical chance matching the bought levels', () => {
    const state = freshState(); state.guide.step = 10; state.rotations = state.lifetimeRotations = '700'
    const before = encodeSave(state)
    const html = renderToStaticMarkup(<Inventory state={state} disabled={false} action={() => {}} selection={{ kind: 'wheel', id: 'main' }} select={() => {}} />)
    expect(text(html)).toContain('Buy 1300 rotationsLevel 0 → 1×1 → ×2 to Pies / ×1 → ×1.5 to Non-Pie ResourcesCapacity: 4 → 5Critical Chance: 0% → 1%')
    expect(text(html)).toContain('Buy Max (2)700 rotationsLevel 0 → 2×1 → ×4 to Pies / ×1 → ×2.25 to Non-Pie ResourcesCapacity: 4 → 6Critical Chance: 0% → 2%')
    expect(encodeSave(state)).toEqual(before)
    const bought = transact(state, { type: 'upgrade-wheel', wheelId: 'main', mode: 'max' })
    expect(bought.rotations).toBe('0'); expect(bought.wheels[0].level).toBe(2)
  })
})
