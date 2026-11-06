import type { GameController } from './controller'

interface ControlChannel { onmessage: ((event: MessageEvent) => void) | null; postMessage(value: string): void; close(): void }
export interface RuntimeEnvironment {
  requestLock?: (wait: boolean, signal: AbortSignal, callback: (held: boolean) => Promise<void>) => Promise<unknown>
  channel(): ControlChannel | null
  repeat(callback: () => void): () => void
  page: EventTarget
  visibility: EventTarget & { readonly hidden: boolean }
  reload(): void
  close(): void
}
interface Session {
  abort: AbortController; channel: ControlChannel | null; cleanup: (() => void)[]
  acquiring: boolean; unlock: (() => void) | null; request: Promise<unknown> | null; release: Promise<void> | null
}
type Controller = Pick<GameController, 'activate' | 'release' | 'standby' | 'tick'>
export function lockRequestOptions(wait: boolean, signal: AbortSignal): LockOptions {
  // Web Locks forbids signal together with ifAvailable. Nonwaiting callbacks
  // are instead guarded by session identity and drained before stop completes.
  return wait ? { signal } : { ifAvailable: true }
}
export class BrowserRuntime {
  private game: Controller
  private env: RuntimeEnvironment
  private wanted = false
  private generation = 0
  private session: Session | null = null
  private stopped: Promise<void>
  constructor(game: Controller, env: RuntimeEnvironment, beforeStart: Promise<void> = Promise.resolve()) { this.game = game; this.env = env; this.stopped = beforeStart }
  start(): Promise<void> {
    if (this.wanted) return this.stopped
    this.wanted = true
    const generation = ++this.generation
    return this.stopped.then(() => {
      if (!this.wanted || generation !== this.generation) return
      const s: Session = { abort: new AbortController(), channel: null, cleanup: [], acquiring: false, unlock: null, request: null, release: null }
      this.session = s
      try { s.channel = this.env.channel() } catch { /* channel is optional */ }
      if (s.channel) s.channel.onmessage = event => { if (this.alive(s) && event.data === 'request-control' && s.unlock) void this.release(s) }
      const on = (target: EventTarget, type: string, handler: EventListener) => {
        target.addEventListener(type, handler)
        s.cleanup.push(() => target.removeEventListener(type, handler))
      }
      s.cleanup.push(this.env.repeat(() => { if (this.alive(s)) void this.game.tick() }))
      on(this.env.visibility, 'visibilitychange', () => { if (this.alive(s) && !this.env.visibility.hidden) void this.game.tick() })
      on(this.env.page, 'pageshow', event => { if (this.alive(s) && (event as PageTransitionEvent).persisted) this.env.reload() })
      // Keep pageshow listening for BFCache restoration; stop() performs disposal.
      on(this.env.page, 'pagehide', () => { if (this.alive(s)) void this.release(s) })
      this.acquire(s, false)
    })
  }
  stop(): Promise<void> {
    if (!this.wanted) return this.stopped
    this.wanted = false; ++this.generation
    const s = this.session
    this.session = null
    if (!s) return this.stopped
    s.abort.abort()
    for (const cleanup of s.cleanup) cleanup()
    if (s.channel) { s.channel.onmessage = null; s.channel.close() }
    // Disable input synchronously, drain the accepted transaction, then unlock.
    // start() waits for this barrier, including any older HMR instance's stop.
    this.stopped = this.release(s).then(async () => { await s.request; this.env.close() })
    return this.stopped
  }
  takeControl() {
    const s = this.session
    if (!s || !this.alive(s)) return
    if (s.release) { this.game.standby('Control is moving between tabs. Try again in a moment.'); return }
    if (s.unlock) { void this.game.activate(); return }
    this.game.standby('Waiting for the active tab to release control. If needed, close that tab, then continue here.')
    s.channel?.postMessage('request-control')
    this.acquire(s, true)
  }
  private alive(s: Session) { return this.wanted && this.session === s }
  private release(s: Session): Promise<void> {
    if (s.release) return s.release
    const unlock = s.unlock
    const drain = this.game.release()
    s.release = drain.then(() => { unlock?.() })
    return s.release
  }
  private acquire(s: Session, wait: boolean) {
    if (!this.alive(s) || s.acquiring || s.unlock) return
    if (!this.env.requestLock) { this.game.standby('This browser needs Web Locks support for safe local saves. Use a current browser on localhost.'); return }
    const requestLock = this.env.requestLock
    s.acquiring = true
    s.request = Promise.resolve().then(() => {
      if (!this.alive(s)) return
      return requestLock(wait, s.abort.signal, async held => {
        if (!this.alive(s)) return
        s.acquiring = false
        if (!held) { this.game.standby(); return }
        let unlock!: () => void
        const hold = new Promise<void>(resolve => { unlock = resolve })
        s.unlock = unlock; s.release = null
        try { await this.game.activate(); await hold }
        finally { s.unlock = null; s.release = null }
      })
    }).catch(() => { if (this.alive(s) && !s.abort.signal.aborted) { s.acquiring = false; this.game.standby('The browser could not reserve this save. Reload to retry.') } })
  }
}
