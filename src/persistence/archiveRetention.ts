import { decodeSave } from './codec'
// Only exact duplicate, readable originals in these completed-operation groups
// are redundant. Unknown/newer/unreadable records and the last original survive.
const prefixes = ['pre-local-recovery:', 'pre-support-frame-repair:', 'cloud-operation-original:']
export function pruneRedundantArchives(store: IDBObjectStore): void {
  const seen = new Set<string>()
  const request = store.openCursor()
  request.onsuccess = () => {
    const cursor = request.result
    if (!cursor) return
    const key = cursor.key
    if (
      typeof key === 'string' &&
      prefixes.some((prefix) => key.startsWith(prefix)) &&
      !key.endsWith(':checkpoints')
    ) {
      const raw = cursor.value as {
        current?: unknown
        backup?: unknown
        snapshot?: unknown
      }
      try {
        const saves =
          raw.snapshot !== undefined
            ? [raw.snapshot]
            : [raw.current, raw.backup].filter((value) => value !== undefined)
        if (saves.length) {
          for (const save of saves) decodeSave(save)
          const bytes = JSON.stringify(raw)
          if (seen.has(bytes)) cursor.delete()
          else seen.add(bytes)
        }
      } catch {
        /* Recovery originals are never discarded because a decoder fails. */
      }
    }
    cursor.continue()
  }
}
