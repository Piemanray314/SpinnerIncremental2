import { rebaseCheckpoints } from './checkpoints'
import type { GameState } from '../game/types'
import { decodeSave, encodeSave } from './codec'
import { RevisionConflict } from './errors'
export const CLOUD_LOAD_ARCHIVE = 'pre-cloud-load'
// Cloud Load is restoration, never earning/merging. The caller stops/drains the
// runtime and owns the same exclusive Web Lock before invoking this primitive.
export async function replaceCloudCheckpoint(factory: IDBFactory, candidate: GameState, expectedRevision: number, signal: AbortSignal): Promise<GameState> {
  signal.throwIfAborted()
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 || expectedRevision >= Number.MAX_SAFE_INTEGER) throw new RevisionConflict('Cannot advance the local save revision.')
  const next = { ...candidate, revision: expectedRevision + 1 }, wire = encodeSave(next)
  const archiveKey = CLOUD_LOAD_ARCHIVE + ':' + crypto.randomUUID()
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    let finished = false
    const r = factory.open('spinner-incremental-local', 1)
    const fail = (error: unknown) => { if (!finished) { finished = true; signal.removeEventListener('abort', abort); reject(error) } }
    const abort = () => fail(signal.reason)
    signal.addEventListener('abort', abort, { once: true })
    r.onupgradeneeded = () => r.transaction!.abort()
    r.onblocked = () => fail(new Error('Local progress is open in an incompatible tab.'))
    r.onerror = () => fail(r.error)
    r.onsuccess = () => {
      if (finished || signal.aborted) { r.result.close(); fail(signal.reason); return }
      finished = true; signal.removeEventListener('abort', abort); resolve(r.result)
    }
  })
  try {
    signal.throwIfAborted()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('saves', 'readwrite'), store = tx.objectStore('saves'), current = store.get('current'), backup = store.get('backup')
      let failure: unknown
      const abort = () => { failure = signal.reason; tx.abort() }
      signal.addEventListener('abort', abort, { once: true })
      backup.onsuccess = () => {
        try {
          signal.throwIfAborted()
          const previous = decodeSave(current.result)
          if (previous.revision !== expectedRevision) throw new RevisionConflict('Local progress changed. Reload before loading from cloud.')
          if (backup.result !== undefined) decodeSave(backup.result)
          store.put({ current: current.result, backup: backup.result }, archiveKey)
          rebaseCheckpoints(store, wire, Date.now(), archiveKey,error=>{failure=error})
          store.put(wire, 'current'); store.put(wire, 'backup')
        } catch (error) { failure = error; tx.abort() }
      }
      tx.oncomplete = () => { signal.removeEventListener('abort', abort); resolve() }
      tx.onabort = () => { signal.removeEventListener('abort', abort); reject(failure ?? tx.error ?? new Error('Cloud progress could not be restored locally.')) }
    })
    return next
  } finally { db.close() }
}
