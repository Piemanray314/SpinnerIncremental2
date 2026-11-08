import type { CloudEnv } from './types'
const ACTIONS = [
  'session',
  'login',
  'callback',
  'logout',
  'save',
  'load',
  'profile',
  'leaderboards',
  'reset-challenge',
  'reset-verify',
  'reset-ack',
  'reset',
]
export function requestMetric(
  env: CloudEnv,
  request: Request,
  response: Response,
  elapsed: number,
): void {
  if (env.CLOUD_METRICS !== '1') return
  const route = new URL(request.url).pathname.replace(/\/$/, '').slice('/api/cloud/'.length)
  console.info('Spinner cloud metric', {
    action: ACTIONS.includes(route) ? route : 'unknown',
    status: response.status,
    elapsedMs: Math.max(0, Math.round(elapsed)),
  })
}
export function leaderboardMetric(env: CloudEnv, hit: boolean, rows: number): void {
  if (env.CLOUD_METRICS === '1')
    console.info('Spinner leaderboard metric', {
      cacheHit: hit,
      rows: Math.max(0, Math.min(300, rows)),
    })
}
