import type { LeaderboardSnapshot } from '../services/leaderboardTypes'
import { LEADERBOARD_CURRENCIES } from '../services/leaderboardTypes'
import { currencyName } from '../presentation/currencies'
import { useFormatting } from './useFormatting'
export interface LeaderboardsProps {
  data: LeaderboardSnapshot | null
  loading: boolean
  message: string
  refreshInSeconds: number
  signedIn?: boolean
  refresh: () => void
}
export function Leaderboards({ data, loading, message, refreshInSeconds, refresh, signedIn }: LeaderboardsProps) {
  const { formatNumber, formatCurrency } = useFormatting()
  return <section className="screen leaderboards-screen" aria-label="Leaderboards">
    <div className="screen-heading"><h1>Leaderboards</h1><button disabled={loading || refreshInSeconds > 0} onClick={refresh}>{loading ? 'Refreshing…' : refreshInSeconds > 0 ? 'Refresh in ' + refreshInSeconds + 's' : 'Refresh Leaderboards'}</button></div>
    <p className="leaderboard-caption">Latest reported totals / Updates every 15 minutes. {signedIn?'Refresh also submits your totals.':'Sign in with Discord in Settings to submit your totals.'}</p>
    {message && <p role="status">{message}</p>}
    <div className="leaderboard-columns" aria-busy={loading}>{LEADERBOARD_CURRENCIES.map(currency => <section key={currency} aria-label={'Lifetime ' + currencyName(currency, undefined, 'title')}>
      <h2>Lifetime {currencyName(currency, undefined, 'title')}</h2>
      <ol>{data?.boards[currency].map(entry => <li key={entry.playerId}><div className="leaderboard-row">
        <img src={entry.avatarUrl} alt="" loading="lazy" referrerPolicy="no-referrer" width="30" height="30" />
        <span className="leaderboard-name" title={'Player ' + entry.playerId}>{entry.name}</span>
        <strong title={formatCurrency(entry.total, currency, { display: 'exact' })}>{formatNumber(entry.total)}</strong>
      </div></li>)}</ol>
      {data && !data.boards[currency].length && <p>No Players Yet</p>}
    </section>)}</div>
  </section>
}
