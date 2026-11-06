import type { PurchaseQuote } from '../game/types'
import { formatNumber } from '../presentation/numbers'
import type { FormatOptions } from '../presentation/numbers'

export const levelText = (quote: PurchaseQuote, disabled: boolean, options: FormatOptions = {}) => quote.count > 0 && !disabled ? 'Level ' + formatNumber(quote.from, options) + ' → ' + formatNumber(quote.to, options) : 'Level ' + formatNumber(quote.from, options)
