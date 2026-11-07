import type { GameState } from './types'
import { CalculationError } from './errors'
export interface Playtime { startedAt:number; activeMs:number; totalMs:number }
export const freshPlaytime=(startedAt:number):Playtime=>({startedAt,activeMs:0,totalMs:0})
// Only the controlling runtime supplies loaded-session milliseconds. Wall time
// supplies total age, never offline active credit or economic rewards.
export function projectPlaytime(saved:Playtime,activeDelta:number,wallNow:number):Playtime {
 const activeMs=saved.activeMs+Math.max(0,Math.floor(activeDelta)),totalMs=Math.max(saved.totalMs,activeMs,Math.floor(wallNow-saved.startedAt),0)
 if(!Number.isSafeInteger(activeMs)||!Number.isSafeInteger(totalMs))throw new CalculationError('PLAYTIME_RANGE','Playtime exceeds its supported range.')
 return {startedAt:saved.startedAt,activeMs,totalMs}
}
export const withPlaytime=(state:GameState,delta:number,wall:number):GameState=>({...state,playtime:projectPlaytime(state.playtime,delta,wall)})
