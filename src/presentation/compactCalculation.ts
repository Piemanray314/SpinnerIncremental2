import { amount, decimal } from '../game/numbers'
import { NumericRangeError } from '../game/errors'
import { categoryOf } from '../game/explanation'
import type { Trace } from '../game/types'

// A view of consecutive eligible factors, not a rewritten or persisted AST.
// Decimal multiplication is not associative at finite precision. If collapsing
// these factors changes the stored result, show the original whole effect.
export function slotSummary(trace: Trace): { base: Trace; factors: Trace[]; scale: string; equivalent: boolean } {
  const factors: Trace[] = []
  let base = trace
  while (base.term === 'slot.scaleStep' && base.op === 'multiply' && base.target === 'slot') {
    const right = base.children[1]
    if (right.unit !== 'factor' || categoryOf(right) !== 'upgrades' || right.source !== trace.source || right.currency !== trace.currency || right.target !== 'slot') break
    factors.unshift(right); base = base.children[0]
  }
  try {
    const scale = factors.reduce((value, factor) => amount(decimal(value).times(factor.value)), '1')
    return { base, factors: factors.filter(factor => factor.value !== '1'), scale, equivalent: factors.length > 0 && amount(decimal(base.value).times(scale)) === trace.value }
  } catch (error) {
    if (!(error instanceof NumericRangeError)) throw error
    return { base: trace, factors: [], scale: '1', equivalent: false }
  }
}
