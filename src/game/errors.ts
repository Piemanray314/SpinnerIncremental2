export class ConfigurationError extends Error {
  readonly checkId: string
  constructor(checkId: string, detail: string) { super(detail); this.name = 'ConfigurationError'; this.checkId = checkId }
}
export class CalculationError extends Error {
  readonly checkId: string
  constructor(checkId: string, detail: string) { super(detail); this.name = 'CalculationError'; this.checkId = checkId }
}
export class NumericRangeError extends CalculationError {
  constructor() { super('NUMERIC_RANGE', 'NUMERIC_RANGE: This value cannot be represented safely.') }
}
// Only this class carries messages approved for direct display to the player.
export class RuleRejection extends Error {}
export function assertNever(value: never, context: string): never {
  throw new ConfigurationError('UNSUPPORTED_HANDLER', context + ': ' + String(value))
}
export function requireConfiguration(condition: unknown, checkId: string, detail: string): asserts condition {
  if (!condition) throw new ConfigurationError(checkId, detail)
}
