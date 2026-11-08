import { fullBuild as freshState } from './fixtures/build'
import { describe, expect, it } from 'vitest'
import { acceptSpin, settleSpin } from '../src/game/engine'
import { amount, decimal } from '../src/game/numbers'
import { landedIndex, normalize, travelToAngle } from '../src/game/geometry'
import { formatNumber as formatRotations } from '../src/presentation/numbers'
describe('continuous angle landing and display precision', () => {
  it('lands at a random real angle rather than snapping to segment centers', () => {
    const pending = acceptSpin(freshState(), 0, () => 0.314159)
    for (const l of pending.pending!.landings) {
      expect(l.to).toBeCloseTo(normalize(-0.314159 * 360), 8)
      expect(l.to % 1).not.toBe(0)
      expect(l.to).not.toBe(225)
      expect(l.travel).toBeGreaterThanOrEqual(1080)
      expect(l.travel).toBeLessThan(1440)
    }
    const done = settleSpin(pending, 3000)
    // Both supports land on empty positions; the Level-1 main contributes 3 × 2.
    expect(done.pies).toBe('6')
    expect(done.last!.landings[0].index).toBe(1)
  })
  it('keeps rendered travel and paid positions consistent at floating-point boundaries', () => {
    for (const count of [1, 2, 4, 7]) for (const from of [0, 45, 180, 315, 359.999999]) for (const sample of [0, Number.EPSILON, 0.25, 0.5, 0.75, 1 - Number.EPSILON / 2]) {
      const result = travelToAngle(from, sample * 360, 3)
      expect(normalize(from + result.travel)).toBe(result.to)
      expect(landedIndex(result.to, count)).toBeGreaterThanOrEqual(0)
      expect(landedIndex(result.to, count)).toBeLessThan(count)
    }
  })
  it('rounds small balances and preserves exact stored rotations', () => {
    expect(formatRotations('19.25')).toBe('19')
    expect(formatRotations('9.87654321')).toBe('10')
    expect(formatRotations('0.012345')).toBe('0.0123')
    expect(formatRotations('12345')).toBe('12,345')
    const done = settleSpin(acceptSpin(freshState(), 0, () => 0.3), 3000)
    const exact = done.rotations
    expect(formatRotations(exact)).toBe('11')
    expect(done.rotations).toBe(amount(decimal(1377 + 1368 + 1362).div(360)))
  })
})
