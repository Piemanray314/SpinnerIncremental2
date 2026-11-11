import type { CriticalResult, Trace } from './types'

const object = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
// Copy and property order are deliberately excluded from calculation meaning.
export function sameTrace(actual: unknown, expected: Trace, semantics = true, depth = 0): actual is Trace {
  return depth <= 256 && object(actual) && typeof actual.label === 'string' && actual.label.length <= 512 &&
    (!semantics || actual.term === expected.term) && actual.op === expected.op && actual.source === expected.source &&
    actual.currency === expected.currency && actual.unit === expected.unit && actual.target === expected.target && actual.value === expected.value &&
    Array.isArray(actual.children) && actual.children.length === expected.children.length &&
    expected.children.every((child, index) => Object.hasOwn(actual.children as unknown[], index) && sameTrace((actual.children as unknown[])[index], child, semantics, depth + 1))
}
export function sameCritical(actual: unknown, expected: CriticalResult): boolean {
  return object(actual) && actual.chance === expected.chance && actual.roll === expected.roll && actual.hits === expected.hits && sameTrace(actual.calculation, expected.calculation)
}
