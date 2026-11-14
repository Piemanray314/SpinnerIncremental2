import {PI_CHALLENGE_MS,validPiAnswer} from '../../src/services/resetProtocol'
import { identity, profile } from './auth'
import { CloudError, configured, cookies, cookieName, json, readJson, hash } from './http'
import { info } from './saves'
import { invalidateLeaderboards } from './leaderboards'
import { piAnswer, randomPiStart } from './pi'
import type { CloudDependencies, CloudEnv } from './types'
const CHALLENGE_MS = PI_CHALLENGE_MS
interface Challenge {
  id: string
  discord_id: string | null
  start_index: number
  expected_revision: number | null
  expires_at: number
  used_at: number | null
}
function object(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new CloudError('input', 400, 'Invalid reset request.')
  return raw as Record<string, unknown>
}
export async function resetRequest(
  request: Request,
  env: CloudEnv,
  deps: CloudDependencies,
  route: string,
): Promise<Response> {
  if (!env.SPINNER_DB)
    throw new CloudError('unavailable', 503, 'Progress reset is unavailable on this address.')
  // A temporarily broken sign-in configuration must never masquerade as a signed-out reset.
  if (!configured(env) && cookies(request)[cookieName(env, 'session')])
    throw new CloudError(
      'unavailable',
      503,
      'Account status is unavailable. Retry before resetting.',
    )
  const account = configured(env) ? await identity(request, env, deps) : null
  const input = object(await readJson(request, 1024)),
    now = deps.now(),
    db = env.SPINNER_DB
  if (input.accountId !== account)
    throw new CloudError(
      'account_changed',
      409,
      'The signed-in account changed. Reopen Reset Progress.',
    )
  if (route === 'reset-challenge') {
    if (Object.keys(input).some((key) => key !== 'accountId'))
      throw new CloudError('input', 400, 'Invalid reset request.')
    const row = account ? await profile(env, account) : null
    const id = crypto.randomUUID(),
      start = randomPiStart(),
      expiresAt = now + CHALLENGE_MS
    await db
      .prepare('DELETE FROM progress_reset_challenges WHERE used_at IS NULL AND expires_at<=?1')
      .bind(now)
      .run()
    // Cloudflare supplies this header; store only its hash and never log it.
    const bucket = await hash(
      'reset:' + (request.headers.get('CF-Connecting-IP') ?? account ?? 'local-anonymous'),
    )
    const inserted = await db
      .prepare(
        'INSERT INTO progress_reset_challenges(id,discord_id,start_index,expected_revision,expires_at,bucket_key) SELECT ?1,?2,?3,?4,?5,?6 WHERE (SELECT COUNT(*) FROM progress_reset_challenges WHERE bucket_key=?6 AND expires_at>?7)<10 RETURNING id',
      )
      .bind(id, account, start, row?.cloud_revision ?? null, expiresAt, bucket, now)
      .first()
    if (!inserted)
      throw new CloudError(
        'reset_rate',
        429,
        'Please wait before requesting another pi challenge.',
        now + CHALLENGE_MS,
      )
    // Only the browser can acknowledge after its fresh checkpoint commits.
    // Unacknowledged receipts are recovery data and have no automatic expiry.
    try {
      await db
        .prepare(
          'DELETE FROM progress_reset_challenges WHERE acknowledged_at IS NOT NULL AND acknowledged_at<?1',
        )
        .bind(now - 30 * 24 * 60 * 60 * 1000)
        .run()
    } catch {
      /* Keep completed history if optional housekeeping is unavailable. */
    }
    return json({ challenge: { id, start, end: start + 9, expiresAt, serverNow:now, accountId: account } })
  }
  if (
    typeof input.id !== 'string' ||
    !/^[a-f0-9-]{36}$/.test(input.id) ||
    typeof input.answer !== 'string' ||
    input.answer.length > 10 ||
    Object.keys(input).some((key) => !['accountId', 'id', 'answer'].includes(key))
  )
    throw new CloudError('input', 400, 'Invalid reset answer.')
  const challenge = await db
    .prepare('SELECT * FROM progress_reset_challenges WHERE id=?1')
    .bind(input.id)
    .first<Challenge>()
  if (!challenge || challenge.discord_id !== account)
    throw new CloudError('reset_challenge', 409, 'Reopen Reset Progress to get a new pi challenge.')
  if (challenge.used_at === null && challenge.expires_at <= now)
    throw new CloudError(
      'reset_expired',
      409,
      'The pi challenge expired. Cancel and reopen Reset Progress.',
    )
  const valid = validPiAnswer(input.answer) && input.answer === piAnswer(challenge.start_index)
  if (route === 'reset-verify') return json({ valid })
  if (route === 'reset-ack') {
    if (!valid || challenge.used_at === null)
      throw new CloudError('reset_challenge', 409, 'Only a completed reset can be acknowledged.')
    await db
      .prepare(
        'UPDATE progress_reset_challenges SET acknowledged_at=COALESCE(acknowledged_at,?1) WHERE id=?2 AND used_at IS NOT NULL',
      )
      .bind(now, challenge.id)
      .run()
    return json({ ok: true })
  }
  if (!valid)
    throw new CloudError(
      'reset_answer',
      422,
      'Enter the correct ten digits of pi before confirming.',
    )
  if (challenge.used_at === null) {
    const updated = await db
      .prepare(
        'UPDATE progress_reset_challenges SET used_at=?1 WHERE id=?2 AND used_at IS NULL AND expires_at>?1 AND (discord_id IS NULL OR EXISTS(SELECT 1 FROM cloud_profiles WHERE discord_id=progress_reset_challenges.discord_id AND cloud_revision=progress_reset_challenges.expected_revision)) RETURNING id',
      )
      .bind(now, challenge.id)
      .first<{ id: string }>()
    if (!updated) {
      const latest = await db
        .prepare('SELECT used_at FROM progress_reset_challenges WHERE id=?1')
        .bind(challenge.id)
        .first<{ used_at: number | null }>()
      if (latest?.used_at === null || !latest)
        throw new CloudError(
          'reset_conflict',
          409,
          'Cloud progress changed. Cancel and reopen Reset Progress.',
        )
    }
  }
  invalidateLeaderboards(db)
  return json({
    resetId: challenge.id,
    account: account ? info(await profile(env, account), env, deps.now()) : null,
  })
}
