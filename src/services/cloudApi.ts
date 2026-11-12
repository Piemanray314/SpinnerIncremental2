import { isAmount } from '../game/numbers'
import {observeAccountClock} from './accountClock'
import type { GameState } from '../game/types'
import { encodeSave } from '../persistence/codec'
import { CLOUD_MAX_BYTES } from './cloudTypes'
import type { CloudInfo, CloudOperation, CloudReceipt, CloudSession } from './cloudTypes'
import { validDiscordAvatarUrl } from './playerProfile'
export {CloudRequestError} from './cloudErrors'
import {CloudRequestError} from './cloudErrors'
import {requestCloudJson} from './jsonRequest'
export const cloudCall=(path:string,signal:AbortSignal,body?:unknown)=>requestCloudJson(path,signal,body,{maximum:CLOUD_MAX_BYTES+8192,unavailable:'Cloud saving is available on the configured hosted game.',invalid:'Cloud storage returned an invalid response.',tooLarge:'The cloud response is too large.',failure:'Cloud storage is unavailable. Local progress is unchanged.'})
const record = (raw: unknown): raw is Record<string, unknown> => raw !== null && typeof raw === 'object' && !Array.isArray(raw)
export function readCloudAccount(raw: unknown): CloudInfo {
  if (!record(raw) || !Number.isSafeInteger(raw.playerId) || Number(raw.playerId) < 1 || !validDiscordAvatarUrl(raw.avatarUrl) || !Number.isSafeInteger(raw.nextNameChangeAt) || Number(raw.nextNameChangeAt) < 0) throw new CloudRequestError('protocol', 'Cloud storage returned an invalid player profile.')
  if (!record(raw) || typeof raw.accountId !== 'string' || !/^\d{17,20}$/.test(raw.accountId) || typeof raw.displayName !== 'string' || raw.displayName.length > 100 || typeof raw.hasSave !== 'boolean' || !Number.isSafeInteger(raw.revision) || Number(raw.revision) < 0 || !(raw.savedAt === null || Number.isSafeInteger(raw.savedAt) && Number(raw.savedAt) >= 0) || !Number.isSafeInteger(raw.nextAllowedAt) || Number(raw.nextAllowedAt) < 0 || typeof raw.ownerExempt !== 'boolean') throw new CloudRequestError('protocol', 'Cloud storage returned an invalid status. Local progress is unchanged.')
  if (raw.progressEpoch !== undefined && (!Number.isSafeInteger(raw.progressEpoch) || Number(raw.progressEpoch) < 0)) throw new CloudRequestError('protocol', 'Cloud storage returned an invalid progress generation.')
  if(raw.serverNow!==undefined&&(!Number.isSafeInteger(raw.serverNow)||Number(raw.serverNow)<0))throw new CloudRequestError('protocol','Cloud storage returned an invalid server clock.')
  const account=raw as unknown as CloudInfo
  observeAccountClock(account)
  return account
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
export function cloudSave(input: CloudOperation, state: GameState, signal: AbortSignal, capturedSnapshot?:unknown) {
  const snapshot = capturedSnapshot ?? encodeSave(state)
  if (new TextEncoder().encode(JSON.stringify(snapshot)).length > CLOUD_MAX_BYTES) throw new CloudRequestError('size', 'This save is too large for cloud storage.')
  return receipt(cloudCall('save', signal, { ...input, reportedAt: Date.now(), snapshot }), input.accountId)
}
export const cloudLoad = (input: CloudOperation, signal: AbortSignal) => receipt(cloudCall('load', signal, { ...input, reportedAt: Date.now() }), input.accountId)
export const changePlayerName = (accountId: string, name: string, signal: AbortSignal) => receipt(cloudCall('profile', signal, { accountId, name }), accountId)

export async function cloudPreview(accountId: string, signal: AbortSignal): Promise<import('./cloudTypes').CloudPreview> {
  const value = await cloudCall('preview', signal)
  if (!record(value)) throw new CloudRequestError('protocol', 'Cloud comparison could not load.')
  const account = readCloudAccount(value.account)
  if (account.accountId !== accountId) throw new CloudRequestError('account_changed', 'The signed-in account changed. Refresh cloud status.')
  const currencies = value.currencies
  if (account.hasSave ? !record(currencies) || ['pies', 'rotations', 'scraps', 'muffins'].some(key => !isAmount(currencies[key])) : currencies !== null) throw new CloudRequestError('protocol', 'Cloud comparison could not load.')
  return { account, currencies: currencies as import('./cloudTypes').CloudPreview['currencies'] }
}
