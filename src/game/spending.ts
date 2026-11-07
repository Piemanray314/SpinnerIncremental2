import type { Currency } from './types'
import { CURRENCIES, UPGRADE_IDS } from './types'
import type { GameState, PurchaseQuote, UpgradeId, UpgradeSpending } from './types'
import { minus, plus } from './numbers'

export const freshSpending = (): UpgradeSpending => Object.fromEntries(UPGRADE_IDS.map(id => [id, {}])) as UpgradeSpending
// Observe the committed quote's actual balance debit at the economy's existing
// precision. Tiny charges can round away; never refund money never deducted.
export function recordUpgradeSpending(state: GameState, id: UpgradeId, quote: PurchaseQuote, before: Pick<GameState, Currency>): void {
  for (const currency of CURRENCIES) {
    if (quote.costs[currency] !== undefined) state.upgradeSpending[id][currency] = plus(state.upgradeSpending[id][currency] ?? '0', minus(before[currency], state[currency]))
  }
}
