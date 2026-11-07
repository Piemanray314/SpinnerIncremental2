import type { GameState } from '../game/types'
import { decodeSave } from '../persistence/codec'
import { RevisionConflict } from '../persistence/errors'
import type { CloudReceipt } from '../services/cloudTypes'
export interface CloudLoadRuntime {
  snapshot(): { mode: string; busy: boolean; state: GameState | null }
  stop(): Promise<void>; start(): Promise<void>
  exclusive<T>(work: () => Promise<T>): Promise<T>
}
export async function restoreFromCloud(runtime: CloudLoadRuntime, download: () => Promise<CloudReceipt>, write: (state: GameState, revision: number, signal: AbortSignal) => Promise<GameState>, signal: AbortSignal): Promise<CloudReceipt> {
  const view = runtime.snapshot()
  if (view.mode !== 'active' || view.busy || !view.state) throw new RevisionConflict('Wait for this tab to finish saving and take control.')
  signal.throwIfAborted()
  let stopped = false
  try {
    await runtime.stop(); stopped = true
    signal.throwIfAborted()
    const receipt = await download()
    signal.throwIfAborted()
    const candidate = decodeSave(receipt.snapshot)
    await runtime.exclusive(() => { signal.throwIfAborted(); return write(candidate, runtime.snapshot().state!.revision, signal) })
    return receipt
  } finally { if (stopped && !signal.aborted) await runtime.start() }
}
