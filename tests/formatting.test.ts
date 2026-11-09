import { UPGRADE } from '../src/content/upgradeIds'
import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { DEFAULT_NOTATION, EFFECT_FORMAT, formatDuration, formatMultiplier, formatNumber, formatPercentage, presentNumber } from '../src/presentation/numbers'
import { CURRENCY_DISPLAY, currencyName, formatCurrency, orderedCurrencies } from '../src/presentation/currencies'
import { formatCosts, presentCosts, presentPurchaseCost } from '../src/presentation/costs'
import { expression, formatTraceValue, slotText } from '../src/presentation/calculations'
import { D } from '../src/game/numbers'
import { acceptSpin, freshState, settleSpin, transact } from '../src/game/engine'
import { canAfford, quotePurchase } from '../src/game/costs'
import { encodeSave } from '../src/persistence/codec'

import { PurchaseButton } from '../src/ui/Purchase'
import { fullBuild } from './fixtures/build'

describe('pure number presentation', () => {
  it.each([['0', '0'], ['1', '1'], ['12.6', '13'], ['123456', '123,456'], ['0.012345', '0.0123'], ['0.0000001', '1.00e-7'], ['1e+150000', '1.00e+150000']])('formats %s as %s', (value, expected) => expect(formatNumber(value)).toBe(expected))
  it('keeps nonzero fractions and values near one honest', () => {
    expect(formatNumber('0.9999')).toBe('0.9999')
    expect(formatNumber('1.00001')).toBe('1.00001')
    expect(formatNumber('0.6')).toBe('0.6')
    expect(formatNumber('1.4')).toBe('1.4')
    expect(formatNumber('1e-1000000000000000')).toBe('1.00e-1000000000000000')
  })
  it('uses HALF_UP rounding consistently across the million boundary', () => {
    expect(formatNumber('999999.49')).toBe('999,999')
    expect(formatNumber('999999.5')).toBe('1.00e+6')
    expect(formatNumber('1000000')).toBe('1.00e+6')
    expect(formatNumber('9994999')).toBe('9.99e+6')
    expect(formatNumber('9995000')).toBe('1.00e+7')
    expect(formatNumber('2.3455', EFFECT_FORMAT)).toBe('2.346')
  })
  it('offers detailed and exact values without expanding huge exponents', () => {
    expect(presentNumber('1234567.890123456789')).toEqual({ text: '1.23e+6', exact: '1.234567890123456789e+6', rounded: true })
    expect(formatNumber('1234567.890123456789', { display: 'detailed' })).toBe('1.23456789012e+6')
    expect(formatNumber('1234567.890123456789', { display: 'exact' })).toBe('1.234567890123456789e+6')
    expect(formatNumber('1234.56789123', { display: 'exact', grouping: false })).toBe('1234.56789123')
    const spy = vi.spyOn(D.prototype, 'toNumber').mockImplementation(() => { throw new Error('Whole-value native conversion') })
    try { expect(formatNumber('1.2345e+1000000000000000')).toBe('1.23e+1000000000000000') } finally { spy.mockRestore() }
  })
  it('accepts explicit notation and precision without a mutable notation preference', () => {
    const notation = { id: 'test', format: (value: InstanceType<typeof D>, digits: number) => value.toExponential(digits - 1) + ' test' }
    expect(formatNumber('1234567', { notation, significantDigits: 4 })).toBe('1.235e+6 test')
    expect(formatNumber('1234567')).toBe('1.23e+6')
    expect(DEFAULT_NOTATION.id).toBe('standard')
    expect(formatNumber('1234.567', { decimalPlaces: 2, grouping: false })).toBe('1234.57')
  })
  it('formats multipliers, percentage points, and millisecond durations', () => {
    expect(formatMultiplier('1')).toBe('×1')
    expect(formatMultiplier('1.25')).toBe('×1.25')
    expect(formatPercentage('1')).toBe('1%')
    expect(formatPercentage('0.012345')).toBe('0.012%')
    expect(formatDuration(0)).toBe('0 seconds')
    expect(formatDuration(1000)).toBe('1 second')
    expect(formatDuration(1250)).toBe('1.25 seconds')
    expect(formatDuration(3000, { style: 'short' })).toBe('3s')
  })
  it('rejects invalid numeric inputs and unsupported precision', () => {
    for (const value of ['NaN', 'Infinity']) expect(() => formatNumber(value)).toThrow()
    for (const significantDigits of [0, 41, 1.5]) expect(() => formatNumber('1', { significantDigits })).toThrow()
    expect(() => formatDuration(-1)).toThrow()
  })
})

describe('currency and validated price presentation', () => {
  it('uses central names, exact-value agreement, and display order', () => {
    expect(formatCurrency('0', 'pies')).toBe('0 pies')
    expect(formatCurrency('1', 'pies')).toBe('1 pie')
    expect(formatCurrency('1', 'rotations', { nameCase: 'title' })).toBe('1 Rotation')
    for (const value of ['0.6', '1.4', '0.9999', '1.00001']) expect(formatCurrency(value, 'pies')).toBe(value + ' pies')
    expect(currencyName('rotations')).toBe('rotations')
    expect(orderedCurrencies()).toEqual(['pies', 'rotations', 'scraps', 'muffins'])
    expect(CURRENCY_DISPLAY.rotations.id).toBe('rotations')
    expect(formatCosts({ rotations: '2', pies: '1' })).toBe('1 pie & 2 rotations')
    expect(formatCosts({ rotations: '1' })).toBe('1 rotation')
    expect(() => formatCurrency('-1', 'pies')).toThrow()
  })
  it('never renders a missing or malformed price as free', () => {
    for (const price of [undefined, null, {}, { pies: '0' }, { pies: '-1' }, { pies: '1.0' }, { unknown: '1' }, { free: false }, { free: true, pies: '1' }]) expect(presentCosts(price)).toMatchObject({ text: 'Unavailable', status: 'unavailable' })
    expect(presentCosts({ free: true })).toMatchObject({ text: 'Free', status: 'free' })
    const paid = quotePurchase({ pies: '100', rotations: '100' }, 0, 2, 1, () => ({ pies: '2' }))
    expect(presentPurchaseCost({ ...paid, costs: {} }).text).toBe('Unavailable')
    expect(presentPurchaseCost({ ...paid, unavailable: 'configuration' }).text).toBe('Unavailable')
    expect(presentPurchaseCost({ ...paid, unavailable: 'numeric' }).text).toBe('Numeric Limit')
    expect(presentPurchaseCost({ ...paid, free: true, costs: {} }).text).toBe('Free')
    expect(presentPurchaseCost({ ...paid, free: true }).text).toBe('Unavailable')
  })
  it('keeps exact prices in tooltips and accessible descriptions without a disclosure', () => {
    const quote = quotePurchase({ pies: '1e+10', rotations: '1e+10' }, 0, 2, 1, () => ({ pies: '1234567' }))
    const html = renderToStaticMarkup(createElement(PurchaseButton, { quote, disabled: false, onBuy: () => {} }))
    expect(html).not.toContain('Exact Cost')
    expect(html).not.toContain('<details')
    expect(html).toContain('title="1.234567e+6 pies"')
    expect(html).toContain('aria-description="Cost: 1.234567e+6 pies"')
    expect(html).toContain('1.234567e+6 pies')
    expect(html).toContain('1.23e+6 pies')
    expect(formatCurrency('9.87654321', 'rotations', { display: 'exact', nameCase: 'title' })).toBe('9.87654321 Rotations')
  })
})

it('keeps units and AST order while formatting calculation explanations', () => {
  const state = acceptSpin(fullBuild(), 0, () => 0.3), spin = state.pending!
  expect(slotText(state, 's1')).toBe('+1 pie')
  expect(expression(spin.pies)).toContain('×')
  const trace = { ...spin.rotations, value: '1', unit: 'degrees' as const }
  expect(formatTraceValue(trace)).toBe('1 degree')
  expect(formatTraceValue({ ...trace, label: 'Pies Multiplier' })).toBe('1 degree')
  expect(formatTraceValue({ ...trace, unit: 'rotations' })).toBe('1 rotation')
  expect(expression(spin.pies, { display: 'exact' })).toBe(expression(spin.pies))
})

it('changing only display options leaves amounts, quotes, purchases, rewards, and serialized saves unchanged', () => {
  const state = freshState(); state.guide.step=2; state.pies = state.lifetimePies = '1234567.890123456789'
  const original = structuredClone(state), wire = encodeSave(state)
  const quote = quotePurchase(state, 0, 3, 'max', () => ({ pies: '12345.6789' }))
  const bought = transact(state, { type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 1 })
  const pending = acceptSpin(state, 0, () => 0.3), pendingWire = encodeSave(pending)
  const reward = settleSpin(pending, 3000), config = [D.precision, D.rounding, D.maxE, D.minE]
  for (const display of ['compact', 'detailed', 'exact'] as const) {
    formatCurrency(state.pies, 'pies', { display })
    presentPurchaseCost(quote, { display })
    expression(pending.pending!.pies, { display })
    expect(canAfford(state, { pies: '1234567.890123456789' })).toBe(true)
    expect(canAfford(state, { pies: '1234567.890123456790' })).toBe(false)
    expect(transact(state, { type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 1 })).toEqual(bought)
    expect(settleSpin(pending, 3000)).toEqual(reward)
    expect(quotePurchase(state, 0, 3, 'max', () => ({ pies: '12345.6789' }))).toEqual(quote)
    expect(encodeSave(state)).toEqual(wire)
    expect(encodeSave(pending)).toEqual(pendingWire)
    expect(state).toEqual(original)
    expect([D.precision, D.rounding, D.maxE, D.minE]).toEqual(config)
  }
})
