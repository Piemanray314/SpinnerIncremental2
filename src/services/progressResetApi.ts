import { cloudCall, readCloudAccount, CloudRequestError } from './cloudApi'
import type { CloudInfo } from './cloudTypes'
export interface ResetChallenge { id: string; start: number; end: number; expiresAt: number; accountId: string | null }
export interface ResetInput { accountId: string | null; id: string; answer: string }
export interface ResetReceipt { resetId: string; account: CloudInfo | null }
const object = (raw: unknown): raw is Record<string, unknown> => !!raw && typeof raw === 'object' && !Array.isArray(raw)
export async function requestResetChallenge(accountId: string | null, signal: AbortSignal): Promise<ResetChallenge> {
  const raw = await cloudCall('reset-challenge', signal, { accountId })
  const c = object(raw) && object(raw.challenge) ? raw.challenge : null
  if (!c || typeof c.id !== 'string' || !/^[a-f0-9-]{36}$/.test(c.id) || !Number.isSafeInteger(c.start) || Number(c.start) < 1 || Number(c.start) > 999991 || c.end !== Number(c.start) + 9 || !Number.isSafeInteger(c.expiresAt) || Number(c.expiresAt) < 0 || c.accountId !== accountId) throw new CloudRequestError('protocol', 'Reset Progress returned an invalid challenge.')
  return c as unknown as ResetChallenge
}
export async function verifyResetAnswer(input: ResetInput, signal: AbortSignal): Promise<boolean> {
  const raw = await cloudCall('reset-verify', signal, input)
  if (!object(raw) || typeof raw.valid !== 'boolean') throw new CloudRequestError('protocol', 'The pi answer could not be verified.')
  return raw.valid
}
export const acknowledgeProgressReset=(input:ResetInput,signal:AbortSignal)=>cloudCall('reset-ack',signal,input)
export async function commitProgressReset(input: ResetInput, signal: AbortSignal): Promise<ResetReceipt> {
  const raw = await cloudCall('reset', signal, input)
  if (!object(raw) || raw.resetId !== input.id) throw new CloudRequestError('protocol', 'Reset completion could not be confirmed. Reload to retry the same reset.')
  const account = raw.account === null ? null : readCloudAccount(raw.account)
  if ((account?.accountId ?? null) !== input.accountId) throw new CloudRequestError('account_changed', 'The signed-in account changed during reset.')
  return { resetId: input.id, account }
}
