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
    ancestors.add(value); stack.push({ value, depth, exit: true })
    if (Array.isArray(value)) {
      requireCheck(value.length <= 10000, 'SAVE_SIZE', 'Oversized save list.')
      for (let index = 0; index < value.length; index++) {
        requireCheck(Object.hasOwn(value, index), 'SAVE_SHAPE', 'Sparse save lists are not supported.')
        stack.push({ value: value[index], depth: depth + 1, exit: false })
      }
    } else {
      const keys = Object.keys(value)
      requireCheck(keys.length <= 10000, 'SAVE_SIZE', 'Oversized save list or object.')
      for (const key of keys) stack.push({ value: (value as Record<string, unknown>)[key], depth: depth + 1, exit: false })
    }
  }
}
