import { decodeSave } from './codec'
import { boundInput } from './bounds'
import { record } from './schema'
import { SaveProblem } from './errors'
import { RULES_POLICY } from '../content/revisions'
import type { RulesPolicy } from '../content/revisions'
import type { GameState } from '../game/types'

// Explicit development compatibility repair, not a permissive normal decoder.
// Only the known one-position, pre-wheel-4 support rows may gain empty positions.
export function repairLegacySupportFrame(raw: unknown, policy: RulesPolicy = RULES_POLICY): GameState | null {
  boundInput(raw)
  if (!record(raw) || raw.version !== 14 || raw.encoding !== 1 || !Array.isArray(raw.wheels)) return null
  const next = structuredClone(raw)
  let changed = false
  for (const wheel of next.wheels as unknown[]) {
    if (!record(wheel)) continue
    const size = wheel.d === 'add-frame' ? 5 : wheel.d === 'multiply-frame' ? 6 : 0
    if (size && Array.isArray(wheel.s) && wheel.s.length === 1 && [1, 2, 3].includes(Number(wheel.p)) && Array.isArray(wheel.h) && wheel.h.length === 2 && wheel.h[0] === null && wheel.h[1] === 0) {
      wheel.s = [...wheel.s, ...Array<null>(size - 1).fill(null)]
      changed = true
    }
  }
  if (!changed) return null
  if (!Number.isSafeInteger(next.revision) || Number(next.revision) < 0 || Number(next.revision) >= Number.MAX_SAFE_INTEGER) throw new SaveProblem('MIGRATION_COUNTER', 'The repair revision cannot advance safely.')
  next.revision = Number(next.revision) + 1
  // All ownership, money, payments, sequences, snapshots and other frame fields
  // must still satisfy the full current decoder. Never truncate or invent items.
  return decodeSave(next, policy)
}
export function frameRepairPlan(current: unknown, backup: unknown, policy: RulesPolicy = RULES_POLICY): { current: GameState; backup: GameState } | null {
  try { decodeSave(current, policy); return null } catch (error) {
    if (!(error instanceof SaveProblem) || error.checkId !== 'FRAME_SCHEMA') throw error
  }
  const repaired = repairLegacySupportFrame(current, policy)
  if (!repaired) return null
  let recovery = repaired
  if (backup !== undefined) {
    try { recovery = decodeSave(backup, policy) } catch (error) {
      if (!(error instanceof SaveProblem) || error.checkId !== 'FRAME_SCHEMA') throw error
      const older = repairLegacySupportFrame(backup, policy)
      if (!older) throw error
      recovery = older
    }
  }
  return { current: repaired, backup: recovery }
}
