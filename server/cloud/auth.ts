import type { CloudDependencies, CloudEnv } from './types'
import { CloudError, cookie, cookieName, cookies, hash, json, origin, randomToken } from './http'
import { discordAvatar, playerStatements } from './players'
export { readProfileMetadata as profile } from './players'
const SESSION_SECONDS = 7 * 24 * 60 * 60
const redirect = (url: string, headers: HeadersInit = {}) => new Response(null, { status: 303, headers: { ...headers, Location: url, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } })
export async function identity(request: Request, env: CloudEnv, deps: CloudDependencies): Promise<string | null> {
  const token = cookies(request)[cookieName(env, 'session')]
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null
  const session = await env.SPINNER_DB!.prepare('SELECT discord_id FROM cloud_sessions WHERE token_hash = ?1 AND expires_at > ?2').bind(await hash(token), deps.now()).first<{ discord_id: string }>()
  return session?.discord_id ?? null
}
export function login(env: CloudEnv) {
  const state = randomToken(), url = new URL('https://discord.com/oauth2/authorize')
  url.search = new URLSearchParams({ client_id: env.DISCORD_CLIENT_ID!, redirect_uri: origin(env) + '/api/cloud/callback', response_type: 'code', scope: 'identify', state }).toString()
  return redirect(url.href, { 'Set-Cookie': cookie(env, 'oauth', state, 600) })
}
export async function callback(request: Request, env: CloudEnv, deps: CloudDependencies) {
  const url = new URL(request.url), state = url.searchParams.get('state'), expected = cookies(request)[cookieName(env, 'oauth')], code = url.searchParams.get('code')
  if (!state || !expected || !/^[a-f0-9]{64}$/.test(state) || state !== expected || !code || code.length > 2048 || url.searchParams.has('error')) return redirect(origin(env) + '/?cloud=signin-failed', { 'Set-Cookie': cookie(env, 'oauth', '', 0) })
  const tokenResponse = await deps.fetch('https://discord.com/api/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: env.DISCORD_CLIENT_ID!, client_secret: env.DISCORD_CLIENT_SECRET!, grant_type: 'authorization_code', code, redirect_uri: origin(env) + '/api/cloud/callback' }), signal: AbortSignal.timeout(10000) })
  if (!tokenResponse.ok) throw new CloudError('oauth', 502, 'Discord sign-in failed. Local progress is unchanged.')
  const token: unknown = await tokenResponse.json()
  if (!token || typeof token !== 'object' || !('access_token' in token) || typeof token.access_token !== 'string' || token.access_token.length > 4096 || !('token_type' in token) || String(token.token_type).toLowerCase() !== 'bearer') throw new CloudError('oauth', 502, 'Discord returned an invalid sign-in response.')
  const meResponse = await deps.fetch('https://discord.com/api/v10/users/@me', { headers: { Authorization: 'Bearer ' + token.access_token }, signal: AbortSignal.timeout(10000) })
  if (!meResponse.ok) throw new CloudError('oauth', 502, 'Discord could not verify this account.')
  const me: unknown = await meResponse.json()
  if (!me || typeof me !== 'object' || !('id' in me) || typeof me.id !== 'string' || !/^\d{17,20}$/.test(me.id) || !('username' in me) || typeof me.username !== 'string' || me.username.length > 100) throw new CloudError('oauth', 502, 'Discord returned an invalid account.')
  const displayName = 'global_name' in me && typeof me.global_name === 'string' && me.global_name.length > 0 && me.global_name.length <= 100 ? me.global_name : me.username
  const session = randomToken(), now = deps.now()
  const avatar = discordAvatar(me.id, 'avatar' in me ? me.avatar : null, 'discriminator' in me ? me.discriminator : '0')
  const previous = cookies(request)[cookieName(env, 'session')]
  // A fresh authenticated browser session must be able to transfer progress immediately.
  const sameDevice = await identity(request, env, deps) === me.id
  await env.SPINNER_DB!.batch([
    env.SPINNER_DB!.prepare('INSERT INTO cloud_profiles (discord_id, display_name) VALUES (?1, ?2) ON CONFLICT(discord_id) DO UPDATE SET display_name = excluded.display_name').bind(me.id, displayName),
    ...playerStatements(env, me.id, avatar),
    ...(!sameDevice ? [env.SPINNER_DB!.prepare('UPDATE cloud_profiles SET next_allowed_at = 0 WHERE discord_id = ?1').bind(me.id)] : []),
    env.SPINNER_DB!.prepare('DELETE FROM cloud_sessions WHERE expires_at <= ?1 OR token_hash = ?2').bind(now, previous && /^[a-f0-9]{64}$/.test(previous) ? await hash(previous) : ''),
    env.SPINNER_DB!.prepare('INSERT INTO cloud_sessions (token_hash, discord_id, expires_at) VALUES (?1, ?2, ?3)').bind(await hash(session), me.id, now + SESSION_SECONDS * 1000),
  ])
  // OAuth bearer/refresh tokens are never stored or sent to the game client.
  const headers = new Headers({ Location: origin(env) + '/?cloud=signed-in', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' })
  headers.append('Set-Cookie', cookie(env, 'oauth', '', 0)); headers.append('Set-Cookie', cookie(env, 'session', session, SESSION_SECONDS))
  return new Response(null, { status: 303, headers })
}
export async function logout(request: Request, env: CloudEnv) {
  const token = cookies(request)[cookieName(env, 'session')]
  if (token && /^[a-f0-9]{64}$/.test(token)) await env.SPINNER_DB!.prepare('DELETE FROM cloud_sessions WHERE token_hash = ?1').bind(await hash(token)).run()
  const response = json({ ok: true }); response.headers.set('Set-Cookie', cookie(env, 'session', '', 0)); return response
}
