import { CalculationError } from './errors'
import { decimal } from './numbers'
import { CURRENCIES } from './types'
import type { GameState } from './types'
import { LIFETIME_KEYS } from '../game/currencies'
// Placement is locked during Play. Names, levels and prices can change, so they
// are deliberately absent from this identity check. Historical frame expansion
// appends empty positions and must not reinterpret an accepted one-position spin.
export function assertPendingOwnership(state: GameState): void {
  const spin = state.pending
  if (!spin || spin.calculationVersion < 13) return
  const ids = [state.loadout.mainWheelId, ...state.loadout.supportWheelIds].filter((id):id is string=>id!==null)
  if (
    spin.landings.length !== ids.length ||
    spin.landings.some((l, i) => {
      const wheel = state.wheels.find((w) => w.id === ids[i])
      return l.wheelId !== ids[i] || !wheel || wheel.slots[l.index] !== l.slotId
    })
  )
    throw new CalculationError(
      'PENDING_OWNERSHIP',
      'Accepted wheel and slot identities disagree with the equipped build.',
    )
}
// Bounded, non-punitive observations. No claims about offline earnings or the
// provenance of imported/restored items; no persistent account flags or bans.
export function consistencyChecks(state: GameState): string[] {
  const checks: string[] = []
  if (
    state.settled === 0 &&
    (decimal(state.lifetimePies).gt(0) || decimal(state.lifetimeRotations).gt(0))
  )
    checks.push('EARNINGS_WITHOUT_SETTLEMENT')
  if (state.wheels.some((w) => w.combo.count > state.settled)) checks.push('COMBO_SETTLEMENT_COUNT')
  for (const c of CURRENCIES) {
    const funding = decimal(state[LIFETIME_KEYS[c]]).plus(state.creditedRefunds[c] ?? '0')
    const committed = Object.values(state.upgradeSpending).reduce(
      (sum, paid) => sum.plus(paid[c] ?? '0'),
      decimal(state[c]),
    )
    // Forty significant digits are stored. A deliberately generous rounding
    // envelope avoids interpreting accumulated decimal loss as impossible funds.
    const tolerance = funding.abs().times('1e-30').times(Math.max(1, state.revision))
    if (committed.minus(funding).gt(tolerance)) checks.push('FUNDING_' + c.toUpperCase())
  }
  return checks
}
