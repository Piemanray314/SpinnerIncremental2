// Primitive guards must not import schema/codec orchestration.
export const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
export function denseArray(value: unknown): value is unknown[] {
  if (!Array.isArray(value)) return false
  for (let index = 0; index < value.length; index++) if (!Object.hasOwn(value, index)) return false
  return true
}
