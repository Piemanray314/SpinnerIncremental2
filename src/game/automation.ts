import { UPGRADE } from '../content/upgradeIds'
import type { GameState } from './types'
// Idle delay after settlement, independent of the accepted spin's duration.
export const autoSpinIntervalMs = (state: Pick<GameState,'upgrades'>): number => Math.max(1000,10000-500*state.upgrades[UPGRADE.autospinInterval])
