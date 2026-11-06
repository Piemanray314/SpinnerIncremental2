import { expect, it, vi } from 'vitest'
import { formatCosts } from '../src/presentation/costs'

vi.mock('../src/presentation/currencies', async importOriginal => {
  const original = await importOriginal<typeof import('../src/presentation/currencies')>()
  return { ...original, CURRENCY_DISPLAY: {
    pies: { ...original.CURRENCY_DISPLAY.pies, order: 20 },
    rotations: { ...original.CURRENCY_DISPLAY.rotations, order: 10 },
  } }
})
it('orders a mixed price by display metadata rather than object keys or a pies-first assumption', () => {
  expect(formatCosts({ pies: '2', rotations: '1' })).toBe('1 rotation & 2 pies')
})
