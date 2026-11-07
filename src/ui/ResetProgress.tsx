import { rememberProgressEpoch } from '../services/progressEpoch'
import { useEffect, useRef, useState } from 'react'
import { requestResetChallenge, verifyResetAnswer } from '../services/progressResetApi'
import type { ResetChallenge } from '../services/progressResetApi'
import { useCloudAccount } from './useCloudAccount'
import { game, startBrowserRuntime, stopBrowserRuntime } from '../runtime/browser'
import { resetCurrentProgress } from '../runtime/progressReset'
import { RevisionConflict } from '../persistence/errors'
import { LEADERBOARD_CACHE_KEY } from '../services/leaderboardClient'
const runtime = {
  snapshot: game.getSnapshot, stop: stopBrowserRuntime, start: startBrowserRuntime,
  exclusive: <T,>(work: () => Promise<T>) => navigator.locks ? navigator.locks.request('spinner-incremental-save', { ifAvailable: true }, lock => {
    if (!lock) throw new RevisionConflict('Another tab controls local progress.'); return work()
  }) : Promise.reject(new RevisionConflict('This browser cannot safely reset local progress.')),
}
export function ResetProgress({ disabled }: { disabled: boolean }) {
  const { session, updateAccount } = useCloudAccount()
  const accountId = session?.available ? session.account?.accountId ?? null : null
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState('')
  const [challenge, setChallenge] = useState<ResetChallenge | null>(null), [answer, setAnswer] = useState(''), [verified, setVerified] = useState(''), [expired, setExpired] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null), running = useRef(false), lifetime = useRef<AbortController | null>(null)
  useEffect(() => { const life = new AbortController(); lifetime.current = life; return () => life.abort() }, [])
  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal()
    if (!open && dialog.current?.open) dialog.current.close()
  }, [open])
  useEffect(() => {
    if (!challenge) return
    const timer = window.setTimeout(() => setExpired(true), Math.max(0, challenge.expiresAt - Date.now()))
    return () => window.clearTimeout(timer)
  }, [challenge])
  useEffect(() => {
    if (!open || !challenge || !/^\d{10}$/.test(answer) || accountId !== challenge.accountId || expired) return
    const check = new AbortController(), value = answer
    void verifyResetAnswer({ id: challenge.id, accountId, answer: value }, check.signal).then(valid => { if (!check.signal.aborted) setVerified(valid ? value : '') }).catch(error => { if (!check.signal.aborted) setMessage(error instanceof Error ? error.message : 'The pi answer could not be checked.') })
    return () => check.abort()
  }, [open, challenge, answer, accountId, expired])
  const begin = async () => {
    if (running.current || !lifetime.current) return
    running.current = true; setOpen(true); setBusy(true); setMessage(''); setAnswer(''); setVerified(''); setChallenge(null); setExpired(false)
    try { const result = await requestResetChallenge(accountId, lifetime.current.signal); if (!lifetime.current.signal.aborted) setChallenge(result) }
    catch (error) { if (!lifetime.current.signal.aborted) setMessage(error instanceof Error ? error.message : 'The reset challenge could not load.') }
    finally { running.current = false; if (!lifetime.current.signal.aborted) setBusy(false) }
  }
  const confirm = async () => {
    if (running.current || !challenge || expired || verified !== answer || !/^\d{10}$/.test(answer) || accountId !== challenge.accountId || !lifetime.current) return
    running.current = true; setBusy(true); setMessage('Resetting progress…')
    try {
      const receipt = await resetCurrentProgress(runtime, indexedDB, { accountId, id: challenge.id, answer }, lifetime.current.signal)
      if (receipt.account) { try { rememberProgressEpoch(localStorage, receipt.account.accountId, receipt.account.progressEpoch ?? 0) } catch { /* Optional metadata. */ } updateAccount(receipt.account) }
      try { localStorage.removeItem(LEADERBOARD_CACHE_KEY) } catch { /* Optional display cache. */ }
      location.reload()
    } catch (error) {
      if (!lifetime.current.signal.aborted) setMessage(error instanceof Error ? error.message : 'Reset did not finish. Reload to retry the confirmed reset.')
    } finally { running.current = false; if (!lifetime.current.signal.aborted) setBusy(false) }
  }
  const valid = !!challenge && !expired && accountId === challenge.accountId && /^\d{10}$/.test(answer) && verified === answer
  return <div className="reset-progress">
    <h3>Reset Progress</h3>
    <p>Do you want to reset ALL progress? This will wipe all data, including cloud saves, and is irreversible.</p>
    {session && !accountId && <p className="small-note">Signed out: only this browser will reset. Sign in to erase cloud saves and leaderboard stats too.</p>}
    <button disabled={disabled || busy || !session} onClick={() => void begin()}>Reset Progress</button>
    <dialog ref={dialog} className="reset-dialog" aria-labelledby="reset-dialog-title" onCancel={event => { if (busy) event.preventDefault(); else setOpen(false) }} onClose={() => { if (!busy) setOpen(false) }}>
      <form onSubmit={event => { event.preventDefault(); void confirm() }}>
        <h3 id="reset-dialog-title">Reset Progress</h3>
        {challenge ? <><p>Enter digits {challenge.start.toLocaleString('en-US')} to {challenge.end.toLocaleString('en-US')} of pi. The first digit is 3.</p><label htmlFor="reset-pi-answer">10 consecutive digits of pi</label><input id="reset-pi-answer" type="text" inputMode="numeric" autoComplete="off" maxLength={10} disabled={busy || expired} value={answer} onChange={event => { setAnswer(event.target.value); setVerified(''); setMessage('') }} autoFocus /></> : <p>{busy ? 'Loading pi challenge…' : 'Cancel and reopen to try again.'}</p>}
        {expired && <p role="status">The pi challenge expired. Cancel and reopen to get another.</p>}
        {message && <p role="status">{message}</p>}
        <div className="reset-dialog-actions"><button type="button" disabled={busy} onClick={() => setOpen(false)}>Cancel</button><button type="submit" disabled={busy || !valid || disabled}>Confirm</button></div>
      </form>
    </dialog>
  </div>
}
