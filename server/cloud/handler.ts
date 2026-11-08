import {requestMetric} from './metrics'
import { resetRequest } from './reset'
import { leaderboardSnapshot, submitLeaderboard } from './leaderboards'
import type { CloudDependencies, CloudEnv } from './types'
import { callback, identity, login, logout, profile } from './auth'
import { CloudError, configured, json, sameOrigin } from './http'
import { info, saveOrLoad } from './saves'
import { renamePlayer } from './players'
import { cloudFailureCategory } from './diagnostics'
async function processCloud(request: Request, env: CloudEnv, dependencies: CloudDependencies = { fetch: (input, init) => globalThis.fetch(input, init), now: Date.now }): Promise<Response> {
  let action = 'unknown'
  try {
    const route = new URL(request.url).pathname.replace(/\/$/, '').slice('/api/cloud/'.length)
    if (!['session', 'login', 'callback', 'logout', 'save', 'load', 'profile', 'leaderboards', 'reset-challenge', 'reset-verify', 'reset-ack', 'reset'].includes(route)) return json({ error: { code: 'not_found', message: 'Unknown cloud action.' } }, 404)
    action = route
    if (['reset-challenge', 'reset-verify', 'reset-ack', 'reset'].includes(route)) { sameOrigin(request, env); if (request.method !== 'POST') return json({ error: { code: 'method', message: 'Use POST for progress reset.' } }, 405); return await resetRequest(request, env, dependencies, route) }
    if (!configured(env)) return route === 'session' ? json({ available: false }) : json({ error: { code: 'unavailable', message: 'Cloud saving is not configured on this deployment.' } }, 503)
    sameOrigin(request, env)
    if (route === 'leaderboards' ? !['GET','POST'].includes(request.method) : ['session', 'login', 'callback'].includes(route) ? request.method !== 'GET' : request.method !== 'POST') return json({ error: { code: 'method', message: 'Unsupported cloud request method.' } }, 405)
    if (route === 'login') return login(env)
    if (route === 'callback') return await callback(request, env, dependencies)
    if (route === 'logout') return await logout(request, env)
    if(route==='leaderboards'&&request.method==='GET')return json({snapshot:await leaderboardSnapshot(env,dependencies.now())})
    const account = await identity(request, env, dependencies)
    if (route === 'session') return json({ available: true, account: account ? info(await profile(env, account), env) : null })
    if (!account) throw new CloudError('authentication', 401, 'Sign in with Discord to use cloud progress.')
    if (route === 'leaderboards') return await submitLeaderboard(request,env,account,dependencies.now())
    if (route === 'profile') return json({ account: info(await renamePlayer(request, env, account, dependencies.now()), env) })
    if (route === 'save' || route === 'load') return await saveOrLoad(request, env, dependencies, account, route)
    throw new CloudError('not_found', 404, 'Unknown cloud action.')
  } catch (error) {
    if (error instanceof CloudError) return json({ error: { code: error.code, message: error.message, ...(error.retryAt === undefined ? {} : { retryAt: error.retryAt }) } }, error.status)
    // Never log OAuth codes, cookies, tokens, snapshots, or credential values.
    const reference = crypto.randomUUID()
    const category = cloudFailureCategory(error)
    console.error('Spinner cloud request failed', { reference, action, category })
    if (['reset-challenge', 'reset-verify', 'reset-ack', 'reset'].includes(action) && category === 'd1_schema') return json({ error: { code: 'reset_unavailable', message: 'Reset Progress is unavailable on this server. Please contact the game owner.', reference } }, 503)
    return json({ error: { code: 'storage', message: action==='leaderboards'?'Leaderboards are unavailable. Local progress is unchanged.':'Cloud storage is unavailable. Local progress is unchanged. Retry the same action.', reference } }, 503)
  }
}

export async function handleCloud(request:Request,env:CloudEnv,dependencies:CloudDependencies={fetch:(input,init)=>globalThis.fetch(input,init),now:Date.now}):Promise<Response>{
 const start=performance.now(),response=await processCloud(request,env,dependencies)
 requestMetric(env,request,response,performance.now()-start)
 return response
}
