import type { Currency, GameState } from './types'
export const LIFETIME_KEYS = { pies:'lifetimePies', rotations:'lifetimeRotations', scraps:'lifetimeScraps', muffins:'lifetimeMuffins' } as const satisfies Record<Currency,keyof GameState>
