import { describe, expect, it, vi } from 'vitest'
import { BrowserRuntime, lockRequestOptions } from '../src/runtime/lifecycle'
import type { RuntimeEnvironment } from '../src/runtime/lifecycle'

const flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve() }
function setup() {
  const page = new EventTarget(), visibility = Object.assign(new EventTarget(), { hidden: false })
  const callbacks = new Set<() => void>(), channels: { onmessage: ((event: MessageEvent) => void) | null; postMessage: ReturnType<typeof vi.fn>; close: ReturnType<typeof vi.fn> }[] = []
  const requests: { wait: boolean; signal: AbortSignal; grant: (held: boolean) => Promise<void> }[] = []
  const game = { activate: vi.fn(async () => {}), release: vi.fn(async () => {}), tick: vi.fn(async () => {}), standby: vi.fn() }
  const env: RuntimeEnvironment = {
    page, visibility, reload: vi.fn(), close: vi.fn(),
    repeat: callback => { callbacks.add(callback); return () => { callbacks.delete(callback) } },
    channel: () => { const channel = { onmessage: null, postMessage: vi.fn(), close: vi.fn() }; channels.push(channel); return channel },
    requestLock: (wait, signal, callback) => new Promise<void>((resolve, reject) => {
      let granted = false
      signal.addEventListener('abort', () => { if (!granted) reject(new DOMException('Aborted', 'AbortError')) }, { once: true })
      requests.push({ wait, signal, grant: async held => { granted = held; await callback(held); resolve() } })
    }),
  }
  return { page, visibility, callbacks, channels, requests, game, env, runtime: new BrowserRuntime(game, env) }
}
describe('browser runtime lifecycle', () => {
  it('uses spec-compatible native lock options for startup and queued takeover', () => {
    const signal = new AbortController().signal
    expect(lockRequestOptions(false, signal)).toEqual({ ifAvailable: true })
    expect(lockRequestOptions(true, signal)).toEqual({ signal })
  })
  it('starts once, stops once, cleans up callbacks/channels/listeners, and can restart', async () => {
    const s = setup(), removePage = vi.spyOn(s.page, 'removeEventListener'), removeVisibility = vi.spyOn(s.visibility, 'removeEventListener')
    await Promise.all([s.runtime.start(), s.runtime.start()])
    expect(s.callbacks.size).toBe(1); expect(s.channels).toHaveLength(1); expect(s.requests).toHaveLength(1)
    void s.requests[0].grant(true); await flush()
    const staleTimer = [...s.callbacks][0], staleMessage = s.channels[0].onmessage!
    staleTimer(); expect(s.game.tick).toHaveBeenCalledTimes(1)
    await Promise.all([s.runtime.stop(), s.runtime.stop()])
    expect(s.game.release).toHaveBeenCalledTimes(1); expect(s.env.close).toHaveBeenCalledTimes(1)
    expect(s.callbacks.size).toBe(0); expect(s.channels[0].onmessage).toBe(null); expect(s.channels[0].close).toHaveBeenCalledTimes(1)
    expect(removePage).toHaveBeenCalledTimes(2); expect(removeVisibility).toHaveBeenCalledTimes(1)
    staleTimer(); staleMessage({ data: 'request-control' } as MessageEvent)
    s.page.dispatchEvent(new Event('pagehide')); s.visibility.dispatchEvent(new Event('visibilitychange'))
    expect(s.game.tick).toHaveBeenCalledTimes(1); expect(s.game.release).toHaveBeenCalledTimes(1)
    await s.runtime.start(); expect(s.requests).toHaveLength(2)
    staleTimer(); expect(s.game.tick).toHaveBeenCalledTimes(1)
    await s.runtime.stop()
  })
  it('aborts queued locks and ignores a stale callback even if a provider grants it late', async () => {
    const s = setup(); await s.runtime.start()
    await s.runtime.stop(); expect(s.requests[0].signal.aborted).toBe(true)
    await s.requests[0].grant(true)
    s.runtime.takeControl(); expect(s.game.activate).not.toHaveBeenCalled()
    await s.runtime.start(); void s.requests[1].grant(true); await flush()
    expect(s.game.activate).toHaveBeenCalledTimes(1)
    await s.runtime.stop()
  })
  it('drains a noncancellable startup request without activating its late grant', async () => {
    const s = setup(); let grant!: () => Promise<void>
    s.env.requestLock = (_wait, _signal, callback) => new Promise<void>(resolve => { grant = async () => { await callback(true); resolve() } })
    await s.runtime.start()
    let stopped = false
    const stopping = s.runtime.stop().then(() => { stopped = true })
    await flush(); expect(stopped).toBe(false); expect(s.callbacks.size).toBe(0)
    await grant(); await stopping
    expect(s.game.activate).not.toHaveBeenCalled(); expect(s.env.close).toHaveBeenCalledTimes(1)
  })
  it('drains activation and releases the old lock before a requested restart', async () => {
    const s = setup(); let finish!: () => void
    s.game.activate.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
    await s.runtime.start(); void s.requests[0].grant(true)
    const stopping = s.runtime.stop(), restarting = s.runtime.start()
    await flush(); expect(s.requests).toHaveLength(1); expect(s.env.close).not.toHaveBeenCalled()
    finish(); await Promise.all([stopping, restarting])
    expect(s.env.close).toHaveBeenCalledTimes(1); expect(s.requests).toHaveLength(2)
    void s.requests[1].grant(true); await flush()
    expect(s.game.activate).toHaveBeenCalledTimes(2)
    await s.runtime.stop()
  })
  it('waits for the prior HMR stop barrier and cancels startup before installation', async () => {
    const s = setup(); let finish!: () => void
    const barrier = new Promise<void>(resolve => { finish = resolve })
    const next = new BrowserRuntime(s.game, s.env, barrier)
    const starting = next.start(), stopping = next.stop()
    expect(s.requests).toHaveLength(0)
    finish(); await Promise.all([starting, stopping])
    expect(s.requests).toHaveLength(0); expect(s.callbacks.size).toBe(0)
  })
  it('requests takeover, handles visibility/BFCache, and keeps unsupported browsers read-only', async () => {
    const s = setup(); await s.runtime.start(); await s.requests[0].grant(false)
    s.runtime.takeControl(); await flush(); expect(s.channels[0].postMessage).toHaveBeenCalledWith('request-control')
    expect(s.requests[1].wait).toBe(true)
    s.visibility.dispatchEvent(new Event('visibilitychange')); expect(s.game.tick).toHaveBeenCalledTimes(1)
    const persisted = new Event('pageshow'); Object.assign(persisted, { persisted: true }); s.page.dispatchEvent(persisted)
    expect(s.env.reload).toHaveBeenCalledTimes(1)
    await s.runtime.stop()
    const other = setup(); other.env.requestLock = undefined
    await other.runtime.start(); expect(other.game.standby).toHaveBeenCalledWith(expect.stringContaining('Web Locks'))
    expect(other.game.activate).not.toHaveBeenCalled(); await other.runtime.stop()
  })
  it('handles synchronous lock-provider failure without creating a writer', async () => {
    const s = setup(); s.env.requestLock = () => { throw new Error('Lock service unavailable') }
    await s.runtime.start(); await flush()
    expect(s.game.standby).toHaveBeenCalledWith(expect.stringContaining('could not reserve'))
    expect(s.game.activate).not.toHaveBeenCalled(); await s.runtime.stop()
  })
})
