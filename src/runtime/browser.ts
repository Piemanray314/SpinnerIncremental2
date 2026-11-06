import { SaveRepository } from '../persistence/repository'
import { GameController } from './controller'
import { BrowserRuntime, lockRequestOptions } from './lifecycle'

function storageFactory() {
  try { return window.indexedDB } catch { return undefined }
}
const repository = new SaveRepository(storageFactory())
export const game = new GameController(repository, { mono: () => performance.now(), wall: () => Date.now() }, () => Math.random())
const runtime = new BrowserRuntime(game, {
  requestLock: navigator.locks ? (wait, signal, callback) => navigator.locks.request('spinner-incremental-save', lockRequestOptions(wait, signal), lock => callback(!!lock)) : undefined,
  channel: () => typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('spinner-incremental-control'),
  repeat: callback => { const timer = window.setInterval(callback, 100); return () => window.clearInterval(timer) },
  page: window, visibility: document, reload: () => location.reload(), close: () => repository.close(),
}, import.meta.hot?.data.stopped as Promise<void> | undefined)
export const startBrowserRuntime = () => runtime.start()
export const stopBrowserRuntime = () => runtime.stop()
export const takeControl = () => runtime.takeControl()
if (import.meta.hot) import.meta.hot.dispose(data => { data.stopped = stopBrowserRuntime() })
