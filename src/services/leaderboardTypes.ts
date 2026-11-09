import type { Amount } from '../game/numbers'
export const LEADERBOARD_CURRENCIES = ['pies', 'rotations', 'scraps', 'muffins'] as const
export const LEADERBOARD_STATS = ['pies', 'rotations', 'scraps', 'feeds', 'muffins'] as const
export const LEADERBOARD_PAGE_SIZE = 3
export type LeaderboardStat = typeof LEADERBOARD_STATS[number]
export type LeaderboardCurrency = typeof LEADERBOARD_CURRENCIES[number]
export interface LeaderboardEntry {
  readonly playerId: number
  readonly name: string
  readonly avatarUrl: string
  readonly total: Amount
}
export interface LeaderboardSnapshot {
  readonly generatedAt: number
  readonly boards: Readonly<Record<LeaderboardStat, readonly LeaderboardEntry[]>>
}
export const LEADERBOARD_LIMIT = 100
export const LEADERBOARD_REFRESH_MS = 60000
export const LEADERBOARD_AUTOMATIC_MS = 15 * 60000
export type LeaderboardTotals = Readonly<Record<LeaderboardStat, Amount>>
