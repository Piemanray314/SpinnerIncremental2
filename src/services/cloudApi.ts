import type { GameState } from '../game/types'
import { encodeSave } from '../persistence/codec'
import { CLOUD_MAX_BYTES } from './cloudTypes'
import type { CloudInfo, CloudOperation, CloudReceipt, CloudSession } from './cloudTypes'
import { validDiscordAvatarUrl } from './playerProfile'
export class CloudRequestError extends Error {
  readonly code: string; readonly retryAt?: number
  constructor(code: string, message: string, retryAt?: number) { super(message); this.code = code; this.retryAt = retryAt }
}
export async function cloudCall(path: string, signal: AbortSignal, body?: unknown): Promise<unknown> {
  const response = await fetch('/api/cloud/' + path, { method: body === undefined ? 'GET' : 'POST', credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    headers: body === undefined ? {} : { 'Content-Type': 'application/json', 'X-Spinner-Request': '1' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
  if (!response.headers.get('Content-Type')?.includes('application/json')) throw new CloudRequestError('unavailable', 'Cloud saving is available on the configured hosted game.')
  const value = await response.json()
  if (!response.ok) throw new CloudRequestError(value?.error?.code ?? 'unavailable', value?.error?.message ?? 'Cloud storage is unavailable. Local progress is unchanged.', value?.error?.retryAt)
  return value
}
const record = (raw: unknown): raw is Record<string, unknown> => raw !== null && typeof raw === 'object' && !Array.isArray(raw)
export function readCloudAccount(raw: unknown): CloudInfo {
  if (!record(raw) || !Number.isSafeInteger(raw.playerId) || Number(raw.playerId) < 1 || !validDiscordAvatarUrl(raw.avatarUrl) || !Number.isSafeInteger(raw.nextNameChangeAt) || Number(raw.nextNameChangeAt) < 0) throw new CloudRequestError('protocol', 'Cloud storage returned an invalid player profile.')
  if (!record(raw) || typeof raw.accountId !== 'string' || !/^\d{17,20}$/.test(raw.accountId) || typeof raw.displayName !== 'string' || raw.displayName.length > 100 || typeof raw.hasSave !== 'boolean' || !Number.isSafeInteger(raw.revision) || Number(raw.revision) < 0 || !(raw.savedAt === null || Number.isSafeInteger(raw.savedAt) && Number(raw.savedAt) >= 0) || !Number.isSafeInteger(raw.nextAllowedAt) || Number(raw.nextAllowedAt) < 0 || typeof raw.ownerExempt !== 'boolean') throw new CloudRequestError('protocol', 'Cloud storage returned an invalid status. Local progress is unchanged.')
  if (raw.progressEpoch !== undefined && (!Number.isSafeInteger(raw.progressEpoch) || Number(raw.progressEpoch) < 0)) throw new CloudRequestError('protocol', 'Cloud storage returned an invalid progress generation.')
  return raw as unknown as CloudInfo
}
async function receipt(raw: Promise<unknown>, expectedAccount: string): Promise<CloudReceipt> {
  const value = await raw
  if (!record(value)) throw new CloudRequestError('protocol', 'Cloud storage returned an invalid response.')
  const verified = readCloudAccount(value.account)
  if (verified.accountId !== expectedAccount) throw new CloudRequestError('account_changed', 'The signed-in account changed. Refresh cloud status.')
  return { account: verified, ...('snapshot' in value ? { snapshot: value.snapshot } : {}) }
}
export async function cloudSession(signal: AbortSignal): Promise<CloudSession> {
  const value = await cloudCall('session', signal)
  if (!record(value) || typeof value.available !== 'boolean') throw new CloudRequestError('protocol', 'Cloud storage returned an invalid status.')
  return value.available ? { available: true, account: value.account === null ? null : readCloudAccount(value.account) } : { available: false }
}
export const cloudLogout = (signal: AbortSignal) => cloudCall('logout', signal, {})
export function cloudSave(input: CloudOperation, state: GameState, signal: AbortSignal) {
  const snapshot = encodeSave(state)
  if (new TextEncoder().encode(JSON.stringify(snapshot)).length > CLOUD_MAX_BYTES) throw new CloudRequestError('size', 'This save is too large for cloud storage.')
  return receipt(cloudCall('save', signal, { ...input, reportedAt: Date.now(), snapshot }), input.accountId)
}
export const cloudLoad = (input: CloudOperation, signal: AbortSignal) => receipt(cloudCall('load', signal, { ...input, reportedAt: Date.now() }), input.accountId)
export const changePlayerName = (accountId: string, name: string, signal: AbortSignal) => receipt(cloudCall('profile', signal, { accountId, name }), accountId)
