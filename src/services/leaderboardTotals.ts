import type {GameState} from '../game/types'
import {amount} from '../game/numbers'
import type {LeaderboardTotals} from './leaderboardTypes'
export function leaderboardTotals(state:GameState):LeaderboardTotals {
 return {pies:state.lifetimePies,rotations:state.lifetimeRotations,scraps:state.lifetimeScraps,feeds:amount(state.prestige.feeds),muffins:state.lifetimeMuffins}
}
