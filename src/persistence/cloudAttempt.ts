import { pruneRedundantArchives } from './archiveRetention'
import { decodeSave, encodeSave } from './codec'
import { RevisionConflict, SaveProblem } from './errors'
import type { GameState } from '../game/types'
import type { CloudOperation } from '../services/cloudTypes'
export const CLOUD_ATTEMPT = 'pending-cloud-operation-v1'
export interface CloudAttempt {
  kind: 'save' | 'load'
  input: CloudOperation
  state: GameState
}
function decode(raw: unknown): CloudAttempt | null {
  if (raw === undefined) return null
  const value = raw as {
    version?: unknown
    kind?: unknown
    input?: CloudOperation
    snapshot?: unknown
  }
  const input = value?.input
  if (
    value?.version !== 1 ||
    !['save', 'load'].includes(String(value.kind)) ||
    !input ||
    typeof input.accountId !== 'string' ||
    typeof input.requestId !== 'string' ||
    !/^\d{17,20}$/.test(input.accountId) ||
    !/^[a-f0-9-]{36}$/.test(input.requestId) ||
    !Number.isSafeInteger(input.expectedRevision) ||
    input.expectedRevision < 0
  )
    throw new SaveProblem(
      'CLOUD_ATTEMPT',
      'An unfinished cloud request needs attention. Its original has been preserved.',
    )
  return { kind: value.kind as 'save' | 'load', input, state: decodeSave(value.snapshot) }
}
async function transaction<T>(
  factory: IDBFactory,
  work: (store: IDBObjectStore, done: (value: T) => void, fail: (error: unknown) => void) => void,
): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const r = factory.open('spinner-incremental-local', 1)
    r.onupgradeneeded = () => r.transaction!.abort()
    r.onerror = () => reject(r.error)
    r.onblocked = () =>
      reject(new RevisionConflict('Close incompatible tabs before using cloud progress.'))
    r.onsuccess = () => resolve(r.result)
  })
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction('saves', 'readwrite')
      let result: T, failure: unknown
      const fail = (e: unknown) => {
        failure = e
        tx.abort()
      }
      try {
        work(
          tx.objectStore('saves'),
          (value) => {
            result = value
          },
          fail,
        )
      } catch (e) {
        fail(e)
      }
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => reject(failure ?? tx.error)
    })
  } finally {
    db.close()
  }
}
export function readCloudAttempt(factory: IDBFactory): Promise<CloudAttempt | null> {
  return transaction(factory, (store, done, fail) => {
    const r = store.get(CLOUD_ATTEMPT)
    r.onsuccess = () => {
      try {
        done(decode(r.result))
      } catch (e) {
        fail(e)
      }
    }
  })
}
export function prepareCloudAttempt(
  factory: IDBFactory,
  attempt: CloudAttempt,
): Promise<CloudAttempt> {
  const wire = {
    version: 1,
    kind: attempt.kind,
    input: { ...attempt.input },
    snapshot: encodeSave(attempt.state),
  }
  return transaction(factory, (store, done, fail) => {
    const r = store.get(CLOUD_ATTEMPT)
    r.onsuccess = () => {
      try {
        const pending = decode(r.result)
        if (pending) {
          if (pending.input.accountId !== attempt.input.accountId || pending.kind !== attempt.kind)
            throw new RevisionConflict(
              'Refresh Cloud Status before starting a different cloud action.',
            )
          done(pending)
          return
        }
        store.put(wire, CLOUD_ATTEMPT)
        done(decode(wire)!)
      } catch (e) {
        fail(e)
      }
    }
  })
}
export function clearCloudAttempt(
  factory: IDBFactory,
  requestId?: string,
  archive = false,
): Promise<void> {
  return transaction(factory, (store, done, fail) => {
    const r = store.get(CLOUD_ATTEMPT)
    r.onsuccess = () => {
      try {
        if (r.result !== undefined) {
          const pending = decode(r.result)
          if (!requestId || pending?.input.requestId === requestId) {
            if (archive) store.put(r.result, 'cloud-operation-original:' + pending!.input.requestId)
            store.delete(CLOUD_ATTEMPT)
            if (archive) pruneRedundantArchives(store)
          }
        }
        done()
      } catch (e) {
        fail(e)
      }
    }
  })
}
