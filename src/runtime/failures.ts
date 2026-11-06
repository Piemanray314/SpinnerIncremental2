import { CalculationError, ConfigurationError, RuleRejection } from '../game/errors'
import { RevisionConflict, SaveProblem } from '../persistence/errors'

export type FailureKind = 'rule' | 'storage' | 'conflict' | 'internal'
export interface Feedback { kind: FailureKind; message: string }
export interface Failure extends Feedback { checkId: string; detail: string }
export type FailureContext = 'action' | 'calculation' | 'storage'
export function classifyFailure(error: unknown, context: FailureContext): Failure {
  const detail = (error instanceof Error ? error.name + ': ' + error.message : String(error)).replace(/[\r\n\t]/g, ' ').slice(0, 128) || 'Unknown local failure'
  if (error instanceof RuleRejection && context === 'action') return { kind: 'rule', message: error.message, checkId: 'ACTION_REJECTED', detail }
  if (error instanceof RevisionConflict) return { kind: 'conflict', message: 'Progress changed in another tab. Reload to continue.', checkId: 'REVISION_CONFLICT', detail }
  if (error instanceof ConfigurationError) return { kind: 'internal', message: 'This game configuration could not be used. Play is paused. Reload to retry.', checkId: error.checkId, detail }
  if (error instanceof CalculationError || error instanceof SaveProblem || error instanceof RuleRejection || context !== 'storage') return { kind: 'internal', message: 'A game calculation could not finish safely. Play is paused. Reload to retry.', checkId: error instanceof CalculationError || error instanceof SaveProblem ? error.checkId : 'INTERNAL_CALCULATION', detail }
  return { kind: 'storage', message: 'Progress could not be saved or loaded. Play is paused. Check browser storage, then retry.', checkId: 'STORAGE_OPERATION', detail }
}
