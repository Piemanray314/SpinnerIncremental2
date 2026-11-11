import { record } from './schema'
import { SaveProblem } from './errors'
import type { GameState } from '../game/types'

export const CHECKPOINT_RECENT = 'checkpoint-recent'
export const CHECKPOINT_OLDER = 'checkpoint-older'
export const CHECKPOINT_INTERVAL_MS = 5 * 60 * 1000
export interface Checkpoint { version: 1; capturedAt: number; save: unknown }
export function readCheckpoint(raw: unknown, decode: (save: unknown) => GameState): { envelope: Checkpoint; state: GameState } | null {
  if (raw === undefined) return null
  if (record(raw) && typeof raw.version === 'number' && raw.version > 1) throw new SaveProblem('SAVE_NEWER', 'This safety checkpoint needs a newer version of the game.')
  if (!record(raw) || raw.version !== 1 || !Number.isSafeInteger(raw.capturedAt) || Number(raw.capturedAt) < 0 || !Object.hasOwn(raw, 'save')) throw new SaveProblem('CHECKPOINT_SHAPE', 'Invalid safety checkpoint.')
  return { envelope: { version: 1, capturedAt: Number(raw.capturedAt), save: raw.save }, state: decode(raw.save) }
}

// Explicit whole-save replacements start a new checkpoint chain. Archive the
// displaced history in the same transaction so recovery never crosses a reset
// or import boundary accidentally. Ordinary migration keeps supported history.
export function rebaseCheckpoints(store: IDBObjectStore, save: unknown, capturedAt: number, archiveKey: string, onFailure:(error:unknown)=>void=()=>{}) {
  const recent = store.get(CHECKPOINT_RECENT), older = store.get(CHECKPOINT_OLDER)
  older.onsuccess = () => {
    try {
      if (recent.result !== undefined || older.result !== undefined) store.put({ recent: recent.result, older: older.result }, archiveKey + ':checkpoints')
      const point: Checkpoint = { version: 1, capturedAt, save }
      store.put(point, CHECKPOINT_RECENT); store.put(point, CHECKPOINT_OLDER)
    } catch(error) { onFailure(error);store.transaction.abort() }
  }
}
