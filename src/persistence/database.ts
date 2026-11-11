import { RevisionConflict } from './errors'

export function openSaveDatabase(factory: IDBFactory, options: {
  name?: string; create?: boolean; blocked?: string
} = {}): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let settled = false
    const request = factory.open(options.name ?? 'spinner-incremental-local', 1)
    const fail = (error: unknown) => { if (!settled) { settled = true; reject(error) } }
    request.onupgradeneeded = () => {
      if (options.create) request.result.createObjectStore('saves')
      else request.transaction!.abort()
    }
    request.onerror = () => fail(request.error)
    request.onblocked = () => fail(new RevisionConflict(options.blocked ?? 'Close incompatible tabs before using local progress.'))
    request.onsuccess = () => {
      if (settled) { request.result.close(); return }
      settled = true; resolve(request.result)
    }
  })
}
