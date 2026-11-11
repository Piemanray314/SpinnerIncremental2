import { useContext, useMemo } from 'react'
import { FormatContext } from './formatContext'
import * as numbers from '../presentation/numbers'
import * as currencies from '../presentation/currencies'
import * as calculations from '../presentation/calculations'
import { presentPurchaseCost } from '../presentation/costs'
import type { Currency, GameState, PurchaseQuote, Trace } from '../game/types'
import type { CurrencyFormatOptions } from '../presentation/currencies'
import type { FormatOptions, Numeric } from '../presentation/numbers'

export function useFormatting() {
  const options = useContext(FormatContext)
  return useMemo(() => ({
    options,
    formatNumber: (v: Numeric, o: FormatOptions = {}) => numbers.formatNumber(v, { ...options, ...o }),
    formatMultiplier: (v: Numeric, o: FormatOptions = {}) => numbers.formatMultiplier(v, { ...options, ...o }),
    formatPercentage: (v: Numeric, o: FormatOptions = {}) => numbers.formatPercentage(v, { ...options, ...o }),
    formatCurrency: (v: string, c: Currency, o: CurrencyFormatOptions = {}) => currencies.formatCurrency(v, c, { ...options, ...o }),
    presentCurrency: (v: string, c: Currency, o: CurrencyFormatOptions = {}) => currencies.presentCurrency(v, c, { ...options, ...o }),
    presentPurchaseCost: (q: PurchaseQuote) => presentPurchaseCost(q, options),
    slotText: (s: GameState, id: string, wheelId?: string, o: FormatOptions = {}) => calculations.slotText(s, id, wheelId, { ...options, ...o }),
    formatTraceValue: (t: Trace, o: FormatOptions = {}) => calculations.formatTraceValue(t, { ...options, ...o }),
  }), [options])
}
