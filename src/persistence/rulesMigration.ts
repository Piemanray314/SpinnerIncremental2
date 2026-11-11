import { RULES_POLICY } from '../content/revisions'
import type { PriceMigration, RulesPolicy } from '../content/revisions'
import { UPGRADES } from '../content/upgrades'
import { CURRENCIES } from '../game/types'
import type { GameState } from '../game/types'
import { minus, plus } from '../game/numbers'
import { requireCheck, SaveProblem } from './errors'
import { validateSave } from './schema'

const currentPaths=new Map<string,readonly PriceMigration[]>()
export function migrationPath(from:string,policy:RulesPolicy):readonly PriceMigration[]{
 if(policy!==RULES_POLICY)return checkedMigrationPath(from,policy)
 const cached=currentPaths.get(from);if(cached)return cached
 const path=Object.freeze(checkedMigrationPath(from,policy));currentPaths.set(from,path);return path
}
function checkedMigrationPath(from: string, policy: RulesPolicy): PriceMigration[] {
  const validId = (v: string) => typeof v === 'string' && v.length > 0 && v.length <= 128
  requireCheck(validId(policy.current) && policy.migrations.length <= 64, 'MIGRATION_POLICY', 'Invalid rules migration configuration.')
  const sources = new Set<string>(), targets = new Set<string>()
  for (const step of policy.migrations) {
    requireCheck(validId(step.from) && validId(step.to) && step.from !== step.to && !sources.has(step.from) && !targets.has(step.to), 'MIGRATION_POLICY', 'Rules migrations must form an explicit unambiguous chain.')
    requireCheck(!step.retainUpgrades || new Set(step.retainUpgrades).size===step.retainUpgrades.length && step.retainUpgrades.every(id=>UPGRADES.some(u=>u.id===id)&&!step.refundUpgrades.includes(id)), 'MIGRATION_RETENTION', 'Invalid retained upgrade policy.')
    sources.add(step.from); targets.add(step.to)
    requireCheck(new Set(step.refundUpgrades).size === step.refundUpgrades.length && step.refundUpgrades.every(id => UPGRADES.some(u => u.id === id && u.refundReset === 'level-only') && !UPGRADES.some(u => u.requires === id)), 'MIGRATION_RETENTION', 'A price reset needs owner-defined grant, prerequisite, unlock, or capacity retention rules. Original progress was preserved.')
  }
  requireCheck(!sources.has(policy.current), 'MIGRATION_POLICY', 'The current rules revision must be terminal.')
  // Reject orphan routes and cycles even when the current save needs no move.
  for (const source of sources) {
    const seen = new Set<string>(); let cursor = source
    while (cursor !== policy.current) {
      requireCheck(!seen.has(cursor), 'MIGRATION_POLICY', 'A rules migration cycle was found.')
      seen.add(cursor)
      const step = policy.migrations.find(s => s.from === cursor)
      requireCheck(step, 'MIGRATION_POLICY', 'A rules migration does not reach the current revision.')
      cursor = step.to
    }
  }
  const path: PriceMigration[] = []; let revision = from
  while (revision !== policy.current) {
    const step = policy.migrations.find(s => s.from === revision)
    if (!step) throw new SaveProblem('CONTENT_VERSION', 'This save uses unsupported rules. It has been left untouched.')
    path.push(step); revision = step.to
  }
  return path
}
export function migrateRules(input: GameState, policy: RulesPolicy = RULES_POLICY, validate = validateSave): GameState {
  const path = migrationPath(input.rulesRevision, policy)
  let state = validate(input, input.rulesRevision)
  for (const step of path) {
    const next = structuredClone(state)
    for (const id of step.refundUpgrades) {
      for (const currency of CURRENCIES) {
        const before = next[currency]
        next[currency] = plus(before, next.upgradeSpending[id][currency] ?? '0')
        next.creditedRefunds[currency] = plus(next.creditedRefunds[currency] ?? '0', minus(next[currency], before))
      }
      next.upgrades[id] = 0
      next.upgradeSpending[id] = {}
    }
    requireCheck(next.revision < Number.MAX_SAFE_INTEGER, 'MIGRATION_COUNTER', 'The save revision cannot advance safely.')
    next.rulesRevision = step.to; next.revision++
    // Lifetimes and accepted/history snapshots are deliberately unchanged.
    state = validate(next, step.to)
  }
  return state
}
