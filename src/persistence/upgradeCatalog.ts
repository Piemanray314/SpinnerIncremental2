import { UPGRADE_IDS } from '../content/upgradeIds'
import type { UpgradeId } from '../content/upgradeIds'
import type { Costs, GlobalUpgrades, UpgradeSpending } from '../game/types'
import { record } from './schema'
import { requireCheck, SaveProblem } from './errors'

// Wire schema stays fixed when the append-only six-digit catalog grows.
export const MAX_UPGRADE_CATALOG = 4096
export const currentUpgradeCatalog = (): UpgradeId[] => [...UPGRADE_IDS]

export function readUpgradeCatalog(raw: unknown): string[] {
  requireCheck(Array.isArray(raw) && raw.length > 0 && raw.length <= MAX_UPGRADE_CATALOG &&
    Array.from(raw).every(id => typeof id === 'string' && /^\d{6}$/.test(id)) && new Set(raw).size === raw.length,
  'UPGRADE_CATALOG', 'Invalid saved upgrade catalog. Original progress was preserved.')
  return [...raw] as string[]
}

export function reconcileUpgradeCatalog(
  ids: readonly string[], levels: unknown, spending: unknown, readCosts: (raw: unknown) => Costs,
): { ids: readonly UpgradeId[]; upgrades: GlobalUpgrades; upgradeSpending: UpgradeSpending; expanded: boolean } {
  requireCheck(record(levels) && Object.keys(levels).length === ids.length && ids.every(id => Object.hasOwn(levels,id)),
    'UPGRADE_SCHEMA', 'An upgrade listed in this save is missing its level. Original progress was preserved.')
  requireCheck(record(spending) && Object.keys(spending).length === ids.length && ids.every(id => Object.hasOwn(spending,id)),
    'UPGRADE_SPENDING', 'An upgrade listed in this save is missing its actual spending. Original progress was preserved.')
  const known = new Set<string>(UPGRADE_IDS)
  if (ids.some(id => !known.has(id))) throw new SaveProblem('SAVE_NEWER', 'This save contains upgrades requiring a newer version of the game. Original records were preserved.')
  const saved = new Set(ids)
  return {
    ids: ids as readonly UpgradeId[],
    upgrades: Object.fromEntries(UPGRADE_IDS.map(id => [id,saved.has(id)?levels[id]:0])) as GlobalUpgrades,
    upgradeSpending: Object.fromEntries(UPGRADE_IDS.map(id => [id,saved.has(id)?readCosts(spending[id]):{}])) as UpgradeSpending,
    expanded: UPGRADE_IDS.some(id => !saved.has(id)),
  }
}

export function needsUpgradeCatalogUpdate(raw: unknown): boolean {
  if (!record(raw) || raw.version !== 29) return false
  const ids = raw.upgradeCatalog
  return !Array.isArray(ids) || ids.length !== UPGRADE_IDS.length || UPGRADE_IDS.some(id => !ids.includes(id))
}
