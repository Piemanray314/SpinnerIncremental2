import type { CloudDependencies, CloudEnv } from './types'
import { callback, identity, login, logout, profile } from './auth'
import { CloudError, configured, json, sameOrigin } from './http'
import { info, saveOrLoad } from './saves'
import { renamePlayer } from './players'
export async function handleCloud(request: Request, env: CloudEnv, dependencies: CloudDependencies = { fetch, now: Date.now }): Promise<Response> {
  try {
    const route = new URL(request.url).pathname.replace(/\/$/, '').slice('/api/cloud/'.length)
    if (!['session', 'login', 'callback', 'logout', 'save', 'load', 'profile'].includes(route)) return json({ error: { code: 'not_found', message: 'Unknown cloud action.' } }, 404)
    if (!configured(env)) return route === 'session' ? json({ available: false }) : json({ error: { code: 'unavailable', message: 'Cloud saving is not configured on this deployment.' } }, 503)
    sameOrigin(request, env)
    if (['session', 'login', 'callback'].includes(route) ? request.method !== 'GET' : request.method !== 'POST') return json({ error: { code: 'method', message: 'Unsupported cloud request method.' } }, 405)
    if (route === 'login') return login(env)
    if (route === 'callback') return await callback(request, env, dependencies)
    if (route === 'logout') return await logout(request, env)
    const account = await identity(request, env, dependencies)
    if (route === 'session') return json({ available: true, account: account ? info(await profile(env, account), env) : null })
    if (!account) throw new CloudError('authentication', 401, 'Sign in with Discord to use cloud progress.')
    if (route === 'profile') return json({ account: info(await renamePlayer(request, env, account, dependencies.now()), env) })
    if (route === 'save' || route === 'load') return await saveOrLoad(request, env, dependencies, account, route)
    throw new CloudError('not_found', 404, 'Unknown cloud action.')
  } catch (error) {
    if (error instanceof CloudError) return json({ error: { code: error.code, message: error.message, ...(error.retryAt === undefined ? {} : { retryAt: error.retryAt }) } }, error.status)
    // Never log OAuth codes, cookies, tokens, snapshots, or credential values.
    console.error('Spinner cloud request failed', error instanceof Error ? error.name : 'UnknownError')
    return json({ error: { code: 'storage', message: 'Cloud storage is unavailable. Local progress is unchanged. Retry the same action.' } }, 503)
  }
}
