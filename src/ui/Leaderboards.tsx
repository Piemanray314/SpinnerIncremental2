import {useState} from 'react'
import type { LeaderboardSnapshot } from '../services/leaderboardTypes'
import { LEADERBOARD_STATS, LEADERBOARD_PAGE_SIZE } from '../services/leaderboardTypes'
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
  const [page,setPage]=useState(0)
  const pageCount=Math.ceil(LEADERBOARD_STATS.length/LEADERBOARD_PAGE_SIZE)
  const stats=LEADERBOARD_STATS.slice(page*LEADERBOARD_PAGE_SIZE,(page+1)*LEADERBOARD_PAGE_SIZE)
  const { formatNumber, formatCurrency } = useFormatting()
  return <section className="screen leaderboards-screen" aria-label="Leaderboards">
    <div className="screen-heading"><h1>Leaderboards</h1><button disabled={loading || refreshInSeconds > 0} onClick={refresh}>{loading ? 'Refreshing…' : refreshInSeconds > 0 ? 'Refresh in ' + refreshInSeconds + 's' : 'Refresh Leaderboards'}</button></div>
    <div className="leaderboard-pages" aria-label="Leaderboard pages"><button disabled={page===0} onClick={()=>setPage(p=>p-1)}>Previous Page</button><span aria-live="polite">Page {page+1} of {pageCount}</span><button disabled={page===pageCount-1} onClick={()=>setPage(p=>p+1)}>Next Page</button></div>
    <p className="leaderboard-caption">Latest reported totals / Updates every 15 minutes. {signedIn?'Refresh also submits your totals.':'Sign in with Discord in Settings to submit your totals.'}</p>
    {message && <p role="status">{message}</p>}
    <div className="leaderboard-columns" aria-busy={loading}>{stats.map(currency => <section key={currency} aria-label={'Lifetime ' + (currency==='feeds'?'Feeds':currencyName(currency, undefined, 'title'))}>
      <h2>Lifetime {(currency==='feeds'?'Feeds':currencyName(currency, undefined, 'title'))}</h2>
      <ol>{data?.boards[currency].map(entry => <li key={entry.playerId}><div className="leaderboard-row">
        <img src={entry.avatarUrl} alt="" loading="lazy" referrerPolicy="no-referrer" width="30" height="30" />
        <span className="leaderboard-name" title={'Player ' + entry.playerId}>{entry.name}</span>
        <strong title={currency==='feeds'?formatNumber(entry.total,{display:'exact'})+' feeds':formatCurrency(entry.total, currency, { display: 'exact' })}>{formatNumber(entry.total)}</strong>
      </div></li>)}</ol>
      {data && !data.boards[currency].length && <p>No Players Yet</p>}
    </section>)}</div>
  </section>
}
