import { prepareProgressReset, readResetIntent, finishProgressReset, abandonRejectedReset } from '../persistence/progressReset'
import { commitProgressReset, acknowledgeProgressReset } from '../services/progressResetApi'
import type { ResetInput, ResetReceipt } from '../services/progressResetApi'
import { CloudRequestError } from '../services/cloudApi'
import { RevisionConflict, SaveProblem } from '../persistence/errors'
import type { CloudLoadRuntime } from './cloudLoad'
type Commit = (input: ResetInput, signal: AbortSignal) => Promise<ResetReceipt>
export async function resumeProgressReset(factory: IDBFactory, commit: Commit = commitProgressReset, now: () => number = Date.now, name = 'spinner-incremental-local'): Promise<ResetReceipt | null> {
  const pending = await readResetIntent(factory, name)
  if (!pending) return null
  try {
    const receipt = await commit(pending.input, new AbortController().signal)
    await finishProgressReset(factory, pending, now(), name)
    if(commit===commitProgressReset){try{await acknowledgeProgressReset(pending.input,new AbortController().signal)}catch{/* Retain receipt if acknowledgement is unavailable. */}}
    return receipt
  } catch (error) {
    // These replies prove that no server reset committed. Unknown/network/authentication
    // outcomes keep the marker: old progress must not be published after a possible reset.
    if (error instanceof CloudRequestError && ['reset_expired', 'reset_conflict', 'reset_answer', 'reset_challenge'].includes(error.code)) {
      await abandonRejectedReset(factory, pending.input.id, name)
      throw error
    }
    throw new SaveProblem('RESET_PENDING', 'A confirmed progress reset is awaiting completion. Check your connection and Discord sign-in, then reload to finish the same reset.')
  }
}
export async function resetCurrentProgress(runtime: CloudLoadRuntime, factory: IDBFactory, input: ResetInput, signal: AbortSignal, commit: Commit = commitProgressReset): Promise<ResetReceipt> {
  const view = runtime.snapshot()
  if (view.mode !== 'active' || view.busy || !view.state) throw new RevisionConflict('Wait for this tab to finish saving and take control before resetting.')
  signal.throwIfAborted()
  await runtime.stop()
  try {
    return await runtime.exclusive(async () => {
      signal.throwIfAborted()
      await prepareProgressReset(factory, input, runtime.snapshot().state!.revision, Date.now())
      // From this point the user's Confirm is durable; navigation must not cancel completion.
      return (await resumeProgressReset(factory, commit))!
    })
  } finally { await runtime.start() }
}
