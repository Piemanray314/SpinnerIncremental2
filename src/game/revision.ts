import { CalculationError } from './errors'
export function nextRevision(revision: number): number {
  if (!Number.isSafeInteger(revision) || revision < 0 || revision >= Number.MAX_SAFE_INTEGER)
    throw new CalculationError('SAVE_REVISION', 'The save revision cannot advance safely.')
  return revision + 1
}
