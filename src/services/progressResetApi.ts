import {PI_CHALLENGE_MS,PI_LAST_START,PI_ANSWER_LENGTH} from './resetProtocol'
import { cloudCall, readCloudAccount, CloudRequestError } from './cloudApi'
import type { CloudInfo } from './cloudTypes'
export interface ResetChallenge { id: string; start: number; end: number; expiresAt: number; serverNow?:number; accountId: string | null }
export interface ResetInput { accountId: string | null; id: string; answer: string }
export interface ResetReceipt { resetId: string; account: CloudInfo | null }
const object = (raw: unknown): raw is Record<string, unknown> => !!raw && typeof raw === 'object' && !Array.isArray(raw)
const expiries=new WeakMap<ResetChallenge,number>()
export const resetChallengeRemaining=(challenge:ResetChallenge)=>Math.max(0,(expiries.get(challenge)??performance.now()+Math.min(PI_CHALLENGE_MS,Math.max(0,challenge.expiresAt-Date.now())))-performance.now())
export async function requestResetChallenge(accountId: string | null, signal: AbortSignal): Promise<ResetChallenge> {
  const sentAt=performance.now()
  const raw = await cloudCall('reset-challenge', signal, { accountId })
  const c = object(raw) && object(raw.challenge) ? raw.challenge : null
  if (!c || typeof c.id !== 'string' || !/^[a-f0-9-]{36}$/.test(c.id) || !Number.isSafeInteger(c.start) || Number(c.start) < 1 || Number(c.start) > PI_LAST_START || c.end !== Number(c.start) + PI_ANSWER_LENGTH - 1 || !Number.isSafeInteger(c.expiresAt) || Number(c.expiresAt) < 0 || c.accountId !== accountId) throw new CloudRequestError('protocol', 'Reset Progress returned an invalid challenge.')
  if(c.serverNow!==undefined&&(!Number.isSafeInteger(c.serverNow)||Number(c.serverNow)<0))throw new CloudRequestError('protocol','Reset Progress returned an invalid clock.')
  const challenge=c as unknown as ResetChallenge
  expiries.set(challenge,sentAt+Math.min(PI_CHALLENGE_MS,Math.max(0,challenge.expiresAt-(challenge.serverNow??Date.now()))))
  return challenge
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
