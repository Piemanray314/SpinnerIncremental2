import { useFormatting } from './useFormatting'
import type { Currency } from '../game/types'

export function CurrencyStat({ value, currency, lifetime = false }: { value: string; currency: Currency; lifetime?: boolean }) {
  const { presentCurrency } = useFormatting()
  const display = presentCurrency(value, currency, { nameCase: 'title' })
  return <div className={'stat-line' + (lifetime ? ' minor' : '')} title={'Exact: ' + display.exact}><strong className={/^[\d.-]+e[+-]?\d+$/.test(display.number) ? 'scientific-value' : undefined} data-testid={(lifetime ? 'lifetime-' : '') + currency}>{display.number}</strong> <span>{lifetime ? 'Lifetime ' : ''}{display.label}</span></div>
}
