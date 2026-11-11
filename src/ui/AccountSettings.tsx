import {accountNow} from '../services/accountClock'
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { useCloudAccount } from './useCloudAccount'
import { changePlayerName, CloudRequestError } from '../services/cloudApi'
import { normalizePlayerName, validPlayerName } from '../services/playerProfile'
import type { CloudInfo } from '../services/cloudTypes'

export function ProfileView({ account, now, busy, draft, setDraft, changeName, actions }: { account: CloudInfo; now: number; busy: boolean; draft: string; setDraft(value: string): void; changeName(): void; actions?: ReactNode }) {
  const available = now >= account.nextNameChangeAt
  const hint = available ? 'Name change available' : 'Wait a day before name changing again'
  return <>
    <div className="account-overview"><div className="player-profile"><img src={account.avatarUrl} width={80} height={80} alt="Your Discord profile picture" referrerPolicy="no-referrer" /><div><h3>{account.displayName}</h3><p>Player ID: {account.playerId}</p><p>Discord Linked</p></div></div>{actions}</div>
    <form className="player-name-form" onSubmit={e => { e.preventDefault(); changeName() }}>
      <label htmlFor="player-name">New Name</label><input id="player-name" type="text" autoComplete="off" maxLength={96} placeholder={hint} aria-describedby="player-name-rule" disabled={busy || !available} value={draft} onChange={e => setDraft(e.target.value)} />
      <button type="submit" disabled={busy || !available || !validPlayerName(normalizePlayerName(draft))}>Change Name</button>
      <p id="player-name-rule">Unique names: 1–24 characters. One change every 24 hours.</p>
    </form>
  </>
}
export function AccountSettings() {
  const { session, refresh, updateAccount, signOut, clearAccount } = useCloudAccount()
  const [draft, setDraft] = useState(''), [busy, setBusy] = useState(false), [message, setMessage] = useState(() => new URLSearchParams(location.search).get('cloud') === 'signin-failed' ? 'Discord sign-in did not finish. Try again.' : ''), [, setNow] = useState(0)
  const life = useRef<AbortController | null>(null), running = useRef(false)
  const account = session?.available ? session.account : null
  useEffect(() => {
    const controller = new AbortController(); life.current = controller; const cancel = () => controller.abort()
    window.addEventListener('pagehide', cancel)
    void refresh(controller.signal).then(() => { if (!controller.signal.aborted) setNow(Date.now()) }).catch(() => {})
    return () => { cancel(); window.removeEventListener('pagehide', cancel) }
  }, [refresh])
  useEffect(() => {
    const delay = Math.max(0, (account?.nextNameChangeAt ?? 0) - accountNow(account))
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(delay + 25, 2147483647))
    return () => window.clearTimeout(timer)
  }, [account])
  const run = async (work: (signal: AbortSignal) => Promise<void>) => {
    const controller = life.current
    if (!controller || controller.signal.aborted || running.current) return
    running.current = true; setBusy(true); setMessage('')
    try { await work(controller.signal) }
    catch (error) { if (!controller.signal.aborted) { setMessage(error instanceof CloudRequestError ? error.message : 'Account update did not finish. Refresh account status before retrying.'); if (error instanceof CloudRequestError && error.code === 'authentication') clearAccount(); else if (error instanceof CloudRequestError && error.code === 'name_cooldown') await refresh(controller.signal).catch(() => {}) } }
    finally { running.current = false; if (!controller.signal.aborted) { setBusy(false); setNow(Date.now()) } }
  }
  return <article className="item-detail account-settings" aria-label="Account Settings"><h2>Account Settings</h2>
    {!session ? <p>Checking Discord account…</p> : !session.available ? <><p>{session.error ?? 'Discord sign-in is not configured on this address. Local play remains available.'}</p>{session.error && <button disabled={busy} onClick={() => void run(refresh)}>Retry Account Status</button>}</> : !account ? <><p>Link Discord for your player profile and cloud progress.</p><a className="cloud-sign-in" href="/api/cloud/login">Sign In with Discord</a></> : <>
      <ProfileView account={account} now={accountNow(account)} busy={busy} draft={draft} setDraft={setDraft} changeName={() => void run(async signal => { const result = await changePlayerName(account.accountId, draft, signal); if (!signal.aborted) { updateAccount(result.account); setDraft(''); setMessage('Name saved.') } })} actions={
        <div className="account-actions" role="group" aria-label="Account Actions"><button disabled={busy} onClick={() => void run(async signal => { await refresh(signal); setMessage('Account status refreshed.') })}>Refresh Account</button><button disabled={busy} onClick={() => void run(async signal => { await signOut(signal); if (!signal.aborted) { setDraft(''); setMessage('Signed out. Local progress is unchanged.') } })}>Sign Out</button></div>
      } />
    </>}
    {message && <p role="status">{message}</p>}
  </article>
}
