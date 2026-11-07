interface EpochStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }
const prefix = 'spinner-local-progress-epoch-v1:'
export function rememberProgressEpoch(storage: EpochStorage, accountId: string, epoch: number): void {
  try { storage.setItem(prefix + accountId, String(epoch)) } catch { /* Optional metadata cannot block an already committed reset/load. */ }
}
// A fresh session token alone does not make an old device's local score current.
export function localProgressEpoch(storage: EpochStorage, accountId: string, serverEpoch: number, cleanLocal: boolean): number {
  if (cleanLocal) { rememberProgressEpoch(storage, accountId, serverEpoch); return serverEpoch }
  try {
    const text = storage.getItem(prefix + accountId)
    if (text !== null && /^(0|[1-9]\d*)$/.test(text) && Number.isSafeInteger(Number(text))) return Number(text)
  } catch { /* Fail closed for non-fresh progress after a reset. */ }
  if (serverEpoch === 0 || cleanLocal) {
    rememberProgressEpoch(storage, accountId, serverEpoch)
    return serverEpoch
  }
  return 0
}
