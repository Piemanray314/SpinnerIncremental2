import { UPGRADE } from '../src/content/upgradeIds'
import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { acceptSpin, freshState, transact } from '../src/game/engine'
import { encodeSave, decodeArchivedSave as decodeSave } from '../src/persistence/codec'
import { D } from '../src/game/numbers'
import { formatNumber, rewardOptions, wheelLabelOptions } from '../src/presentation/numbers'
import { formatCurrency } from '../src/presentation/currencies'
import { formatCosts } from '../src/presentation/costs'
import { NOTATIONS, shortScaleName } from '../src/presentation/notations'
import { slotSummary } from '../src/presentation/compactCalculation'
import { leaf, operation } from '../src/game/trace'
import { FormatContext } from '../src/ui/formatContext'
import { Breakdown } from '../src/ui/Breakdown'
import { BuildEditor } from '../src/ui/BuildEditor'
import { WheelView } from '../src/ui/WheelView'
import { PurchaseButton } from '../src/ui/Purchase'
import { CurrencyStat } from '../src/ui/CurrencyStats'
import { quotePurchase } from '../src/game/costs'
import { fullBuild , payingRandom } from './fixtures/build'
import v7 from './fixtures/v7.json'

describe('approved notation modes', () => {
  it.each([
    ['1e6', '1M', '1.00e6', '1B', '1 Million'],
    ['1e9', '1B', '1.00e9', '1C', '1 Billion'],
    ['1e18', '1Qt', '1.00e18', '1F', '1 Quintillion'],
    ['1e24', '1Sp', '1.00e24', '1H', '1 Septillion'],
    ['1e27', '1O', '1.00e27', '1I', '1 Octillion'],
    ['1e30', '1N', '1.00e30', '1J', '1 Nonillion'],
    ['1e33', '1D', '1.00e33', '1K', '1 Decillion'],
    ['1e105', '1.00e105', '1.00e105', '1AI', '1 Quattuortrigintillion'],
  ])('formats %s through every mode', (input, ...expected) => {
    expect(Object.values(NOTATIONS).map(notation => formatNumber(input, { notation }))).toEqual(expected)
  })
  it('keeps the existing million threshold, normal small values, and rounded group carries', () => {
    for (const notation of Object.values(NOTATIONS)) {
      expect(formatNumber('999999.49', { notation })).toBe('999,999')
      expect(formatNumber('0.0000001', { notation })).toBe('1.00e-7')
      expect(formatNumber('0.6', { notation })).toBe('0.6')
    }
    expect(formatNumber('999999.5', { notation: NOTATIONS.standard })).toBe('1M')
    expect(formatNumber('999500000', { notation: NOTATIONS.standard })).toBe('1B')
    expect(formatNumber('123456789', { notation: NOTATIONS.letters })).toBe('123B')
    expect(formatCosts({ rotations: '1000000000', pies: '1000000' }, { notation: NOTATIONS.standard })).toBe('1M pies & 1B rotations')
  })
  it('uses Pattern short-scale assimilation and zero/multiple thousand chunks', () => {
    expect(shortScaleName(24)).toBe('Tresvigintillion')
    expect(shortScaleName(27)).toBe('Sesvigintillion')
    expect(shortScaleName(28)).toBe('Septemvigintillion')
    expect(shortScaleName(101)).toBe('Centillion')
    expect(shortScaleName(1001)).toBe('Millinillion')
    expect(shortScaleName(1002)).toBe('Millimillion')
    expect(shortScaleName(1000001)).toBe('Millinillinillion')
    const spy = vi.spyOn(D.prototype, 'toNumber').mockImplementation(() => { throw Error('Whole native conversion') })
    try {
      for (const notation of Object.values(NOTATIONS)) expect(formatNumber('1.2345e1000000000000000', { notation }).length).toBeLessThan(200)
    } finally { spy.mockRestore() }
  })
  it('changes scoped UI prices and balances without mutable formatter defaults', () => {
    const quote = quotePurchase({ pies: '1000000000', rotations: '0' }, 0, 1, 1, () => ({ pies: '1000000' }))
    for (const mode of ['standard', 'letters', 'silly'] as const) {
      const html = renderToStaticMarkup(createElement(FormatContext.Provider, { value: { notation: NOTATIONS[mode] } }, [
        createElement(PurchaseButton, { key: 'price', quote, disabled: false, onBuy: () => {} }),
        createElement(CurrencyStat, { key: 'balance', value: '1e9', currency: 'rotations' }),
      ]))
      expect(html).toContain(formatCurrency('1e6', 'pies', { notation: NOTATIONS[mode] }))
      expect(html).toContain(formatNumber('1e9', { notation: NOTATIONS[mode] }))
      expect(html).toContain('1e+6 pies') // unrounded title stays canonical/exact
    }
    expect(formatNumber('1e6')).toBe('1.00e+6')
  })
})

describe('context-specific rounding and compact explanations', () => {
  it('rounds final rewards >=1 to whole quantities but preserves sub-one detail', () => {
    expect(formatCurrency('1.4', 'pies', rewardOptions('1.4'))).toBe('1 pie')
    expect(formatCurrency('1.5', 'rotations', rewardOptions('1.5'))).toBe('2 rotations')
    expect(formatNumber('0.12345678', rewardOptions('0.12345678'))).toBe('0.123457')
    const spin = acceptSpin(fullBuild(), 0, payingRandom()).pending!
    const html = renderToStaticMarkup(createElement(Breakdown, { spin }))
    expect(html).toContain('10 rotations</strong>')
    expect(html).toContain('9.908333333333333333333333333333333333333') // source value remains accessible
  })
  it('rounds Play sector labels from 100, leaving editor previews precise', () => {
    expect(formatNumber('99.1234', wheelLabelOptions('99.1234'))).toBe('99.123')
    expect(formatNumber('100.49', wheelLabelOptions('100.49'))).toBe('100')
    expect(formatNumber('100.5', wheelLabelOptions('100.5'))).toBe('101')
    const s = freshState(); s.slots[0].level = 92; s.upgrades[UPGRADE.economicBoom] = 1; s.upgrades[UPGRADE.tastyPies] = 2
    const wheel = s.wheels[0]
    const play = renderToStaticMarkup(createElement(WheelView, { wheel, state: s }))
    const editor = renderToStaticMarkup(createElement(WheelView, { wheel, state: s, editor: true }))
    expect(play).toContain('>302</text>'); expect(editor).toContain('>302.4</text>')
    expect(play).toContain('+302.4 pies') // exact SVG title
  })
  it('aggregates eligible factors and flat subtrees with all original terms in details', () => {
    const s = fullBuild(); s.slots[1].level = 6
    s.upgrades[UPGRADE.tastyPies] = 3; s.upgrades[UPGRADE.scrumptiousPies] = 1; s.upgrades[UPGRADE.economicBoom] = 2
    const spin = acceptSpin(s, 0, payingRandom()).pending!, before = structuredClone(spin)
    const summary = slotSummary(spin.landings[0].calculation)
    expect(summary).toMatchObject({ base: { value: '21' }, scale: '5.6', equivalent: true })
    expect(summary.factors.map(t => t.value)).toEqual(['2', '1.4', '2'])
    expect(spin.pies.value).toBe('406.4256') // (21 ×5.6 +3.36) ×3.36
    const text = renderToStaticMarkup(createElement(Breakdown, { spin })).replace(/<[^>]*>/g, '').replace(/\s/g, '')
    expect(text).toContain('(((21×5.6)+3.36)×3.36)=406pies')
    expect(text).not.toContain('TastyPies'); expect(text).not.toContain('Scrumptious')
    expect(spin).toEqual(before)
    const rename = (t: typeof summary.base) => { t.label = 'unrelated words'; t.children.forEach(rename) }
    rename(spin.landings[0].calculation)
    expect(slotSummary(spin.landings[0].calculation).scale).toBe('5.6')
    s.loadout.supportWheelIds.reverse()
    expect(acceptSpin(s, 0, payingRandom()).pending!.pies.value).toBe('398.496') // 117.6 ×3.36 +3.36
  })
  it('falls back when Decimal regrouping would change the accepted effect', () => {
    const base = leaf('1.23456789012345678901234567890123456789', 'base', 's1')
    const factors = ['1.23456789012345678901234567890123456789', '1.987654321098765432109876543210987654321']
    const trace = factors.reduce((left, value) => operation('multiply', [left, leaf(value, 'factor', 's1', 'pies', 'factor', 'slot', 'slot.scrumptiousScale')], 'effect', 's1', 'pies', 'pies', 'slot', 'slot.scaleStep'), base)
    expect(slotSummary(trace).equivalent).toBe(false)
  })
  it('keeps wheel navigation within the workbench', () => {
    const html = renderToStaticMarkup(createElement(BuildEditor, { state: fullBuild(), disabled: false, action: () => {}, openItem: () => {} }))
    expect(html).toMatch(/aria-label="Wheel Workbench">.*class="wheel-cycle">.*<\/article>/)
    expect(html).toContain('Previous Active Wheel'); expect(html).toContain('Next Active Wheel')
  })
})

describe('saved display preference compatibility', () => {
  it('defaults missing schema-7 preference without a reset and round-trips every supported choice', () => {
    const s = acceptSpin(freshState(), 100, payingRandom())
    const old = structuredClone(v7.fresh) as unknown as Record<string, unknown>; delete old.numberFormat
    expect(decodeSave(old)).toEqual(decodeSave(v7.fresh))
    const missingCurrent = encodeSave(s) as unknown as Record<string, unknown>; delete missingCurrent.numberFormat
    expect(() => decodeSave(missingCurrent)).toThrow()
    for (const mode of ['standard', 'scientific', 'letters', 'silly'] as const) {
      const next = transact(s, { type: 'number-format', mode })
      expect(decodeSave(encodeSave(next))).toEqual(next)
      expect({ ...next, revision: s.revision, numberFormat: s.numberFormat }).toEqual(s)
    }
    expect(() => decodeSave({ ...old, numberFormat: 'unsupported' })).toThrow()
    expect(() => transact(s, { type: 'number-format', mode: 'bad' as 'standard' })).toThrow('supported number display')
  })
})
