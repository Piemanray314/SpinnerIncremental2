import type { SlotchaRoll } from './slotchaTypes'
export const slotchaPause = (roll: SlotchaRoll) => roll.version===1 ? 0 : roll.pauseMs
export const slotchaDuration = (roll: SlotchaRoll) => 4*(roll.stageMs+slotchaPause(roll))
export function slotchaPhase(roll: SlotchaRoll,elapsed: number) {
  const pause=slotchaPause(roll),step=roll.stageMs+pause,time=Math.max(0,elapsed)
  const stage=Math.min(3,Math.floor(time/step)),start=stage*step
  return {stage,start,completed:Math.min(4,Math.floor((time+pause)/step)),holding:pause>0 && time-start>=roll.stageMs,finished:time>=slotchaDuration(roll)}
}
