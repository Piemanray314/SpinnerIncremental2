import {CLOUD_ACTIONS,cloudRoute} from './routes'
import {LEADERBOARD_STATS,LEADERBOARD_LIMIT} from '../../src/services/leaderboardTypes'
import type { CloudEnv } from './types'
export function requestMetric(
  env: CloudEnv,
  request: Request,
  response: Response,
  elapsed: number,
): void {
  if (env.CLOUD_METRICS !== '1') return
  const route = cloudRoute(request)
  console.info('Spinner cloud metric', {
    action: (CLOUD_ACTIONS as readonly string[]).includes(route) ? route : 'unknown',
    status: response.status,
    elapsedMs: Math.max(0, Math.round(elapsed)),
  })
}
export function leaderboardMetric(env: CloudEnv, hit: boolean, rows: number): void {
  if (env.CLOUD_METRICS === '1')
    console.info('Spinner leaderboard metric', {
      cacheHit: hit,
      rows: Math.max(0, Math.min(LEADERBOARD_STATS.length * LEADERBOARD_LIMIT, rows)),
    })
}
