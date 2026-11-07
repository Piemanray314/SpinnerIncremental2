import { settleSlotcha } from '../src/game/slotcha'
import { claimSlotcha } from '../src/game/slotchaChoice'
import type { GameState } from '../src/game/types'
// Tests of owned-slot math explicitly complete the new Claim step as well.
export function settleAndClaim(state:GameState,elapsed:number):GameState {
  const done=settleSlotcha(state,elapsed)
  return done.slotcha.offer?claimSlotcha(done,Math.max(done.slotcha.offer.startedAt+elapsed,done.slotcha.readyAt)):done
}
