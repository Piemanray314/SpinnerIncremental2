import { useFormatting } from './useFormatting'
import type { PurchaseQuote } from '../game/types'
import { levelText } from './purchaseText'

export function PurchaseButton({ quote, disabled, onBuy, label, shop = false }: { quote: PurchaseQuote; disabled: boolean; onBuy: () => void; label?: string; shop?: boolean }) {
  const { presentPurchaseCost, formatNumber, options } = useFormatting()
  const price = presentPurchaseCost(quote)
  return <><button className="big-upgrade purchase-button" disabled={disabled || quote.count === 0} onClick={onBuy} title={'Exact Cost: ' + price.exact} aria-description={'Exact Cost: ' + price.exact}>
    {label && <span className="purchase-label">{label}</span>}
    <span className="purchase-cost">{price.text}</span>
    <small>{shop ? 'Buy ' + formatNumber(quote.count) : levelText(quote, disabled, options)}</small>
  </button>{price.rounded && <details className="exact-values"><summary>Exact Cost</summary><p>{price.exact}</p></details>}</>
}
