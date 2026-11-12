export const CLOUD_MAX_BYTES = 256 * 1024
export interface CloudInfo {
  serverNow?: number
  progressEpoch?: number
  accountId: string; displayName: string; hasSave: boolean; revision: number
  playerId: number; avatarUrl: string; nextNameChangeAt: number
  savedAt: number | null; nextAllowedAt: number; ownerExempt: boolean
}
export type CloudSession = { available: false; error?: string } | { available: true; account: CloudInfo | null }
export interface CloudReceipt { account: CloudInfo; snapshot?: unknown }
export interface CloudOperation { accountId: string; expectedRevision: number; requestId: string }

export interface CloudPreview { account: CloudInfo; currencies: Pick<import('../game/types').GameState, 'pies' | 'rotations' | 'scraps' | 'muffins'> | null }
