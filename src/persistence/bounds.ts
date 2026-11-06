import { requireCheck } from './errors'

// Shape/size guard only: never interprets a property name as an economic value.
export function boundInput(input: unknown): void {
  const stack = [{ value: input, depth: 0, exit: false }], ancestors = new Set<object>()
  let nodes = 0
  while (stack.length) {
    const { value, depth, exit } = stack.pop()!
    if (typeof value !== 'object' || value === null) {
      requireCheck(++nodes <= 250000 && depth <= 256, 'SAVE_SIZE', 'The local save exceeds safe reading limits.')
      continue
    }
    if (exit) { ancestors.delete(value); continue }
    requireCheck(++nodes <= 250000 && depth <= 256 && !ancestors.has(value), 'SAVE_SIZE', 'The local save exceeds safe reading limits.')
    if (Array.isArray(value)) requireCheck(value.length <= 10000, 'SAVE_SIZE', 'Oversized save list.')
    const values = Array.isArray(value) ? Array.from(value) : Object.values(value)
    requireCheck(values.length <= 10000, 'SAVE_SIZE', 'Oversized save list or object.')
    ancestors.add(value); stack.push({ value, depth, exit: true })
    for (const child of values) stack.push({ value: child, depth: depth + 1, exit: false })
  }
}
