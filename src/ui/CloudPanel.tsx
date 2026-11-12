import { CloudCompareDialog } from './CloudCompareDialog'
import type { CloudPreview } from '../services/cloudTypes'
import type { GameState } from '../game/types'
import {exclusiveProgress} from '../runtime/exclusiveProgress'
import {accountNow} from '../services/accountClock'
import {
  readCloudAttempt,
  prepareCloudAttempt,
  clearCloudAttempt,
} from '../persistence/cloudAttempt'
import { rememberProgressEpoch } from '../services/progressEpoch'
import { useEffect, useRef, useState, useCallback } from 'react'
import { restoreFromCloud } from '../runtime/cloudLoad'
import { replaceCloudCheckpoint } from '../persistence/cloudRestore'
import { RevisionConflict, SaveProblem } from '../persistence/errors'
import { cloudLoad, cloudSave, cloudPreview, CloudRequestError } from '../services/cloudApi'
import type { CloudInfo } from '../services/cloudTypes'
import { useCloudAccount } from './useCloudAccount'
import type { View } from '../runtime/controller'
type Attempt = import('../persistence/cloudAttempt').CloudAttempt
const runtime=exclusiveProgress({held:'Another tab controls local progress.',unsupported:'This browser cannot safely replace local progress.'})
export function CloudPanel({ view, openSettings }: { view: View; openSettings(): void }) {
  const { session, refresh: refreshAccount, updateAccount, clearAccount } = useCloudAccount()
  const [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<{kind:'save'|'load';local:GameState;capturedAt:number|null;cloud:CloudPreview;trigger:HTMLElement}|null>(null),
    [clock, setClock] = useState(0),
    [retryState, setRetryState] = useState<{accountId:string|undefined;kind:'save'|'load'}|null>(null)
  const lifetime = useRef<AbortController | null>(null),
    running = useRef(false),
    attempt = useRef<Attempt | null>(null)
  const account: CloudInfo | null = session?.available ? session.account : null
  const accountId = account?.accountId
  useEffect(() => {
    const life = new AbortController()
    lifetime.current = life
    const cancel = () => life.abort()
    window.addEventListener('pagehide', cancel)
    return () => {
      cancel()
      window.removeEventListener('pagehide', cancel)
    }
  }, [accountId])
  const currentAccount = useRef(account?.accountId)
  useEffect(() => { currentAccount.current = accountId }, [accountId])
  const retry=retryState?.accountId===accountId?retryState?.kind??null:null
  const setRetry=useCallback((kind:'save'|'load'|null)=>setRetryState(kind?{accountId,kind}:null),[accountId])
  useEffect(() => {
    attempt.current = null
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
  }, [accountId,setRetry])
  useEffect(() => {
    if (!account) return
    const timer = window.setTimeout(
      () => setClock(accountNow(account)),
      Math.min(2147483647, Math.max(0, account.nextAllowedAt - accountNow(account)) + 50),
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
      if (!life.signal.aborted || lifetime.current !== life) {
        setBusy(false)
        setClock(accountNow(account))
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
    const current = runtime.snapshot()
    if (!account || current.mode !== 'active' || current.busy || !current.saved || !current.state)
      throw new RevisionConflict('Wait for this tab to be active and finish saving.')
    if (!attempt.current || attempt.current.kind !== kind)
      attempt.current = {
        kind,
        state: confirm?.kind === kind ? confirm.local : current.state,
        input: {
          accountId: account.accountId,
          expectedRevision: confirm?.cloud.account.revision ?? account.revision,
          requestId: crypto.randomUUID(),
        },
      }
    const pending = await prepareCloudAttempt(indexedDB, attempt.current)
    attempt.current = pending
    setMessage(kind === 'save' ? 'Saving to cloud…' : 'Loading cloud progress…')
    return (
      kind === 'save'
        ? cloudSave(pending.input, pending.state, signal, pending.snapshot)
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
  const begin = async (kind:'save'|'load', signal:AbortSignal, trigger:HTMLElement) => {
    if (!account) return
    const preview = await cloudPreview(account.accountId, signal)
    if (signal.aborted || currentAccount.current !== account.accountId) return
    updateAccount(preview.account)
    if (!preview.account.ownerExempt && preview.account.nextAllowedAt > accountNow(preview.account) && retry !== kind)
      throw new CloudRequestError('cooldown', 'Cloud Save and Cloud Load share a one-minute cooldown.')
    const current = runtime.snapshot()
    if (current.mode !== 'active' || current.busy || !current.saved || !current.state)
      throw new RevisionConflict('Wait for this tab to be active and finish saving.')
    if (kind === 'save' && !preview.account.hasSave && retry !== kind) {
      // Use the freshly checked revision even when another device removed the save.
      attempt.current = {kind, state: current.state, input: {accountId: account.accountId, expectedRevision: preview.account.revision, requestId: crypto.randomUUID()}}
      await execute(kind, signal)
      return
    }
    setConfirm({kind, local: retry === kind && attempt.current ? attempt.current.state : current.state, capturedAt: retry === kind ? null : Date.now(), cloud: preview, trigger})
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
            Reset Cloud Status
          </button>
        )}
      </section>
    )
  const disabled = busy || view.mode !== 'active' || view.busy,
    cooldown = !!account && !account.ownerExempt && account.nextAllowedAt > Math.max(clock,accountNow(account))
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
              onClick={e => { const trigger=e.currentTarget; void run(signal => begin('save', signal, trigger)) }}
            >
              {retry === 'save' ? 'Retry Cloud Save' : 'Cloud Save'}
            </button>
            <button
              disabled={
                disabled || retry === 'save' || !account.hasSave || (cooldown && retry !== 'load')
              }
              onClick={e => { const trigger=e.currentTarget; void run(signal => begin('load', signal, trigger)) }}
            >
              {retry === 'load' ? 'Retry Cloud Load' : 'Cloud Load'}
            </button>
          </div>
          {confirm && confirm.cloud.account.accountId === accountId && (
            <CloudCompareDialog kind={confirm.kind} local={confirm.local} capturedAt={confirm.capturedAt} cloud={confirm.cloud} trigger={confirm.trigger} busy={disabled} confirm={() => void run(signal => execute(confirm.kind, signal))} cancel={() => setConfirm(null)} />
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
