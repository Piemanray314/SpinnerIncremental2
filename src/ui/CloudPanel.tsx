import {
  readCloudAttempt,
  prepareCloudAttempt,
  clearCloudAttempt,
} from '../persistence/cloudAttempt'
import { rememberProgressEpoch } from '../services/progressEpoch'
import { useEffect, useRef, useState } from 'react'
import { game, startBrowserRuntime, stopBrowserRuntime } from '../runtime/browser'
import { restoreFromCloud } from '../runtime/cloudLoad'
import { replaceCloudCheckpoint } from '../persistence/cloudRestore'
import { RevisionConflict, SaveProblem } from '../persistence/errors'
import { cloudLoad, cloudSave, CloudRequestError } from '../services/cloudApi'
import type { CloudInfo, CloudOperation } from '../services/cloudTypes'
import { useCloudAccount } from './useCloudAccount'
import type { GameState } from '../game/types'
import type { View } from '../runtime/controller'
type Attempt = {
  kind: 'save' | 'load'
  input: CloudOperation
  state: GameState
}
const runtime = {
  snapshot: game.getSnapshot,
  stop: stopBrowserRuntime,
  start: startBrowserRuntime,
  exclusive: <T,>(work: () => Promise<T>) =>
    navigator.locks
      ? navigator.locks.request('spinner-incremental-save', { ifAvailable: true }, (lock) => {
          if (!lock) throw new RevisionConflict('Another tab controls local progress.')
          return work()
        })
      : Promise.reject(new RevisionConflict('This browser cannot safely replace local progress.')),
}
export function CloudPanel({ view, openSettings }: { view: View; openSettings(): void }) {
  const { session, refresh: refreshAccount, updateAccount, clearAccount } = useCloudAccount()
  const [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<'save' | 'load' | null>(null),
    [clock, setClock] = useState(0),
    [retry, setRetry] = useState<'save' | 'load' | null>(null)
  const lifetime = useRef<AbortController | null>(null),
    running = useRef(false),
    attempt = useRef<Attempt | null>(null)
  const account: CloudInfo | null = session?.available ? session.account : null
  useEffect(() => {
    const life = new AbortController()
    lifetime.current = life
    const cancel = () => life.abort()
    window.addEventListener('pagehide', cancel)
    return () => {
      cancel()
      window.removeEventListener('pagehide', cancel)
    }
  }, [])
  const accountId = account?.accountId
  useEffect(() => {
    const life = new AbortController()
    if (accountId)
      void readCloudAttempt(indexedDB)
        .then((pending) => {
          if (!life.signal.aborted && pending?.input.accountId === accountId) {
            attempt.current = pending
            setRetry(pending.kind)
          }
        })
        .catch(() => {
          if (!life.signal.aborted)
            setMessage('An unfinished cloud request needs attention. Its original is preserved.')
        })
    return () => life.abort()
  }, [accountId])
  useEffect(() => {
    if (!account) return
    const timer = window.setTimeout(
      () => setClock(Date.now()),
      Math.min(2147483647, Math.max(0, account.nextAllowedAt - Date.now()) + 50),
    )
    return () => window.clearTimeout(timer)
  }, [account])
  const run = async (work: (signal: AbortSignal) => Promise<void>) => {
    const life = lifetime.current
    if (!life || life.signal.aborted || running.current) return
    running.current = true
    setBusy(true)
    setMessage('')
    try {
      await work(life.signal)
    } catch (error) {
      if (!life.signal.aborted) {
        setMessage(
          error instanceof CloudRequestError || error instanceof RevisionConflict
            ? error.message
            : error instanceof SaveProblem
              ? 'The cloud save could not be validated. Local progress is unchanged.'
              : 'Cloud operation did not finish. Check local progress before retrying the same action.',
        )
        if (error instanceof CloudRequestError && error.code === 'authentication') clearAccount()
        if (
          error instanceof CloudRequestError &&
          !['storage', 'unavailable'].includes(error.code)
        ) {
          try {
            await clearCloudAttempt(indexedDB, attempt.current?.input.requestId, true)
            attempt.current = null
            setRetry(null)
          } catch {
            setRetry(attempt.current?.kind ?? null)
          }
        } else if (attempt.current) setRetry(attempt.current.kind)
      }
    } finally {
      running.current = false
      if (!life.signal.aborted) {
        setBusy(false)
        setClock(Date.now())
      }
    }
  }
  const refresh = async (signal: AbortSignal) => {
    await refreshAccount(signal)
    if (!signal.aborted) {
      await clearCloudAttempt(indexedDB, undefined, true)
      setConfirm(null)
      attempt.current = null
      setRetry(null)
    }
  }
  const execute = async (kind: 'save' | 'load', signal: AbortSignal) => {
    const current = game.getSnapshot()
    if (!account || current.mode !== 'active' || current.busy || !current.saved || !current.state)
      throw new RevisionConflict('Wait for this tab to be active and finish saving.')
    if (!attempt.current || attempt.current.kind !== kind)
      attempt.current = {
        kind,
        state: current.state,
        input: {
          accountId: account.accountId,
          expectedRevision: account.revision,
          requestId: crypto.randomUUID(),
        },
      }
    const pending = await prepareCloudAttempt(indexedDB, attempt.current)
    attempt.current = pending
    setMessage(kind === 'save' ? 'Saving to cloud…' : 'Loading cloud progress…')
    return (
      kind === 'save'
        ? cloudSave(pending.input, pending.state, signal)
        : restoreFromCloud(
            runtime,
            async () => {
              const result = await cloudLoad(pending.input, signal)
              if (result.account.accountId !== pending.input.accountId)
                throw new CloudRequestError(
                  'account_changed',
                  'The signed-in account changed. Refresh cloud status.',
                )
              return result
            },
            (state, revision, abort) => replaceCloudCheckpoint(indexedDB, state, revision, abort),
            signal,
          )
    ).then(async (result) => {
      if (!signal.aborted) {
        await clearCloudAttempt(indexedDB, pending.input.requestId)
        if (kind === 'load') {
          try {
            rememberProgressEpoch(
              localStorage,
              result.account.accountId,
              result.account.progressEpoch ?? 0,
            )
          } catch {
            /* Optional metadata. */
          }
        }
        updateAccount(result.account)
        setMessage(
          kind === 'save'
            ? 'Progress saved to cloud.'
            : 'Cloud progress restored and saved locally.',
        )
        setConfirm(null)
        attempt.current = null
        setRetry(null)
      }
    })
  }
  if (!session)
    return (
      <section className="cloud-panel">
        <p>Checking Cloud Save…</p>
      </section>
    )
  if (!session.available)
    return (
      <section className="cloud-panel">
        <h2>Cloud Progress</h2>
        <p>
          {session.error ?? 'Cloud saving is not configured here. Local saving remains active.'}
        </p>
        {session.error && (
          <button disabled={busy} onClick={() => void run(refresh)}>
            Retry Cloud Status
          </button>
        )}
      </section>
    )
  const disabled = busy || view.mode !== 'active' || view.busy,
    cooldown = !!account && !account.ownerExempt && account.nextAllowedAt > clock
  return (
    <section
      className="cloud-panel"
      aria-label="Cloud Progress"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <h2>Cloud Progress</h2>
      {!account ? (
        <>
          <p>Sign in through Settings to use cloud progress.</p>
          <button onClick={openSettings}>Open Settings</button>
        </>
      ) : (
        <>
          <p>Signed in as {account.displayName}</p>
          <p>
            {account.savedAt === null
              ? 'No cloud save yet.'
              : 'Cloud saved: ' + new Date(account.savedAt).toLocaleString()}
          </p>
          {cooldown && (
            <p>
              Cloud Save / Load available at {new Date(account.nextAllowedAt).toLocaleTimeString()}.
            </p>
          )}
          <div className="cloud-actions">
            <button
              disabled={disabled || retry === 'load' || (cooldown && retry !== 'save')}
              onClick={() => setConfirm('save')}
            >
              {retry === 'save' ? 'Retry Cloud Save' : 'Cloud Save'}
            </button>
            <button
              disabled={
                disabled || retry === 'save' || !account.hasSave || (cooldown && retry !== 'load')
              }
              onClick={() => setConfirm('load')}
            >
              {retry === 'load' ? 'Retry Cloud Load' : 'Cloud Load'}
            </button>
          </div>
          {confirm && (
            <div role="group" aria-label="Confirm Cloud Action">
              <p>
                {retry === confirm
                  ? 'Retry the same cloud request? A retried save uses its original snapshot.'
                  : confirm === 'load'
                    ? 'Replace local progress with this cloud save? Current local checkpoints will be archived.'
                    : 'Save current local progress to this account? The previous cloud snapshot will be kept as a backup.'}
              </p>
              <button
                disabled={disabled}
                onClick={() => void run((signal) => execute(confirm, signal))}
              >
                Confirm Cloud {confirm === 'save' ? 'Save' : 'Load'}
              </button>
              <button disabled={busy} onClick={() => setConfirm(null)}>
                Cancel
              </button>
            </div>
          )}
          <div className="cloud-actions">
            <button disabled={busy} onClick={() => void run(refresh)}>
              Refresh Cloud Status
            </button>
            <button onClick={openSettings}>Account Settings</button>
          </div>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  )
}
