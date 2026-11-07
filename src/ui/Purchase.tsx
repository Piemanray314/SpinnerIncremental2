import type { GuideTarget } from '../game/guideHints'
import type { GameState } from '../game/types'
import { GuideBadge } from './GuideBadge'
import type { ReactNode } from 'react'
import { useFormatting } from './useFormatting'
import type { PurchaseQuote } from '../game/types'
import { levelText } from './purchaseText'

export function PurchaseButton({ quote, disabled, onBuy, label, shop = false, effect, guide }: { quote: PurchaseQuote; disabled: boolean; onBuy: () => void; label?: string; shop?: boolean; effect?: ReactNode; guide?:{state:GameState;target:GuideTarget} }) {
  const { presentPurchaseCost, formatNumber, options } = useFormatting()
  const price = presentPurchaseCost(quote)
  return <><button className="big-upgrade purchase-button" disabled={disabled || quote.count === 0} onClick={e=>{e.stopPropagation();onBuy()}} title={'Exact Cost: ' + price.exact} aria-description={'Exact Cost: ' + price.exact}>
    {guide&&<GuideBadge state={guide.state} target={guide.target} />}
    {label && <span className="purchase-label">{label}</span>}
    <span className="purchase-cost">{price.text}</span>
    <small>{shop ? 'Buy ' + formatNumber(quote.count) : levelText(quote, disabled, options)}</small>
    {effect && <span className="purchase-effect">{effect}</span>}
  </button>{price.rounded && <details className="exact-values"><summary>Exact Cost</summary><p>{price.exact}</p></details>}</>
}
