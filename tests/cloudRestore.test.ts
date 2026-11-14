import { CHECKPOINT_RECENT, CHECKPOINT_OLDER } from '../src/persistence/checkpoints'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { acceptSpin, freshState, settleSpin } from '../src/game/engine'
import { encodeSave, decodeSave } from '../src/persistence/codec'
import { CLOUD_LOAD_ARCHIVE, replaceCloudCheckpoint } from '../src/persistence/cloudRestore'
import { restoreFromCloud } from '../src/runtime/cloudLoad'
import type { CloudLoadRuntime } from '../src/runtime/cloudLoad'
import type { CloudReceipt } from '../src/services/cloudTypes'
import { SaveRepository } from '../src/persistence/repository'
import { cloudLoad, cloudSave, cloudSession, cloudPreview } from '../src/services/cloudApi'
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })
const signal = () => new AbortController().signal
const info = { accountId: '123456789012345678', displayName: 'Fixture', playerId: 2, avatarUrl: 'https://cdn.discordapp.com/embed/avatars/0.png', nextNameChangeAt: 0, hasSave: true, revision: 1, savedAt: 1000, nextAllowedAt: 3601000, ownerExempt: false }
async function fixture() {
  const factory = new IDBFactory(), repo = new SaveRepository(factory)
  const local = freshState(); local.pies = local.lifetimePies = '100'
  await repo.save(local, null); repo.close()
  const db = await new Promise<IDBDatabase>(resolve => { const r = factory.open('spinner-incremental-local', 1); r.onsuccess = () => resolve(r.result) })
  const read = (key: string) => new Promise<unknown>(resolve => { const tx = db.transaction('saves'), r = tx.objectStore('saves').get(key); tx.oncomplete = () => resolve(r.result) })
  const put = (key: string, value: unknown) => new Promise<void>(resolve => { const tx = db.transaction('saves', 'readwrite'); tx.objectStore('saves').put(value, key); tx.oncomplete = () => resolve() })
  const keys = () => new Promise<IDBValidKey[]>(resolve => { const tx=db.transaction('saves'),r=tx.objectStore('saves').getAllKeys();tx.oncomplete=()=>resolve(r.result) })
  return { factory, repo, local, read, put, keys, close: () => db.close() }
}
describe('cloud restoration stays atomic and separate from earnings', () => {
  it('archives local checkpoints and restores accepted outcomes once without merging balances/lifetimes', async () => {
    const f = await fixture()
    try {
      const pending = acceptSpin(freshState(), 1000, () => .3), before = await f.read('current')
      const next = await replaceCloudCheckpoint(f.factory, pending, 0, signal())
      expect(next).toEqual({ ...pending, revision: 1 })
      const archive=(await f.keys()).find(key=>typeof key==='string'&&key.startsWith(CLOUD_LOAD_ARCHIVE+':')&&!key.endsWith(':checkpoints')) as string
      expect(await f.read(archive)).toEqual({ current: before, backup: before })
      expect(await f.read('current')).toEqual(await f.read('backup'))
      expect(await f.read(CHECKPOINT_RECENT)).toMatchObject({save:encodeSave(next)})
      expect(await f.read(CHECKPOINT_OLDER)).toMatchObject({save:encodeSave(next)})
      expect(await f.read(archive+':checkpoints')).toMatchObject({recent:{save:before}})
      const done = settleSpin(decodeSave(await f.read('current')), 3000)
      expect(done.pies).toBe('3'); expect(done.lifetimePies).toBe('3'); expect(settleSpin(done, 9000)).toBe(done)
    } finally { f.close() }
  })
  it('preserves every displaced original and legacy archive across successive loads', async () => {
    const f=await fixture()
    try {
      const first=await f.read('current'),legacy={current:{version:999}}
      await f.put(CLOUD_LOAD_ARCHIVE,legacy)
      const b=freshState();b.pies=b.lifetimePies='200'
      await replaceCloudCheckpoint(f.factory,b,0,signal())
      const second=await f.read('current')
      await replaceCloudCheckpoint(f.factory,freshState(),1,signal())
      const keys=(await f.keys()).filter((key):key is string=>typeof key==='string'&&key.startsWith(CLOUD_LOAD_ARCHIVE+':')&&!key.endsWith(':checkpoints'))
      expect(keys).toHaveLength(2)
      const pairs=await Promise.all(keys.map(key=>f.read(key)))
      expect(pairs).toContainEqual({current:first,backup:first})
      expect(pairs).toContainEqual({current:second,backup:second})
      for(const key of keys)expect(await f.read(key+':checkpoints')).toBeDefined()
      expect(await f.read(CLOUD_LOAD_ARCHIVE)).toEqual(legacy)
    } finally { f.close() }
  })
  it('refuses stale revisions, invalid/newer backup and cancelled loads without altering originals', async () => {
    const f = await fixture()
    try {
      const before = await f.read('current')
      await expect(replaceCloudCheckpoint(f.factory, freshState(), 3, signal())).rejects.toThrow(/changed/)
      await f.put('backup', { version: 999 })
      await expect(replaceCloudCheckpoint(f.factory, freshState(), 0, signal())).rejects.toThrow(/newer/)
      expect(await f.read('backup')).toEqual({ version: 999 }); expect(await f.read('current')).toEqual(before)
      const abort = new AbortController(); abort.abort()
      await expect(replaceCloudCheckpoint(f.factory, freshState(), 0, abort.signal)).rejects.toThrow()
      expect(await f.read(CLOUD_LOAD_ARCHIVE)).toBeUndefined()
    } finally { f.close() }
  })
  it('rolls back staged cloud replacement and its archive on a storage failure', async () => {
    const f = await fixture(), originalPut = IDBObjectStore.prototype.put
    try {
      const before = await f.read('current')
      vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function(this: IDBObjectStore, value, key) { if (key === 'backup') throw Error('Local disk fixture'); return originalPut.call(this, value, key) })
      await expect(replaceCloudCheckpoint(f.factory, freshState(), 0, signal())).rejects.toThrow(/Local disk/)
      expect(await f.read('current')).toEqual(before); expect(await f.read('backup')).toEqual(before); expect(await f.read(CLOUD_LOAD_ARCHIVE)).toBeUndefined()
    } finally { f.close() }
  })
  it('rolls back the whole restore if rebasing the safety history fails', async () => {
    const f=await fixture(), put=IDBObjectStore.prototype.put
    try {
      const before=await f.read('current'), recent=await f.read(CHECKPOINT_RECENT)
      vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value,key){if(key===CHECKPOINT_OLDER)throw Error('Safety history write failed');return put.call(this,value,key)})
      await expect(replaceCloudCheckpoint(f.factory,freshState(),0,signal())).rejects.toThrow()
      expect(await f.read('current')).toEqual(before);expect(await f.read('backup')).toEqual(before)
      expect(await f.read(CHECKPOINT_RECENT)).toEqual(recent);expect(await f.read(CLOUD_LOAD_ARCHIVE)).toBeUndefined()
    }finally{f.close()}
  })
  it('closes a late database connection after cancellation instead of resuming obsolete work', async () => {
    const close = vi.fn(), abort = new AbortController()
    const request = { result: { close }, onsuccess: null as (() => void) | null }
    const factory = { open: () => request } as unknown as IDBFactory
    const pending = replaceCloudCheckpoint(factory, freshState(), 0, abort.signal)
    abort.abort()
    await expect(pending).rejects.toThrow()
    request.onsuccess!(); expect(close).toHaveBeenCalledOnce()
  })
  it('stops/drains before downloading, locks before restoring, and never restarts aborted stale work', async () => {
    const events: string[] = [], abort = new AbortController()
    const runtime: CloudLoadRuntime = { snapshot: () => ({ mode: 'active', busy: false, state: freshState() }), stop: async () => { events.push('stop') }, start: async () => { events.push('start') }, exclusive: async work => { events.push('lock'); try { return await work() } finally { events.push('unlock') } } }
    const receipt: CloudReceipt = { account: info, snapshot: encodeSave(freshState()) }
    await restoreFromCloud(runtime, async () => { events.push('download'); return receipt }, async state => { events.push('write'); return state }, signal())
    expect(events).toEqual(['stop', 'download', 'lock', 'write', 'unlock', 'start'])
    events.length = 0
    const write = vi.fn()
    await expect(restoreFromCloud(runtime, async () => { abort.abort(); return receipt }, write, abort.signal)).rejects.toThrow()
    expect(write).not.toHaveBeenCalled(); expect(events).toEqual(['stop'])
  })
  it('resumes local play after invalid downloads or a competing-tab lock failure', async () => {
    const start = vi.fn(), write = vi.fn(), runtime: CloudLoadRuntime = { snapshot: () => ({ mode: 'active', busy: false, state: freshState() }), stop: async () => {}, start, exclusive: async () => { throw Error('Other tab fixture') } }
    await expect(restoreFromCloud(runtime, async () => ({ account: info, snapshot: { version: 999 } }), write, signal())).rejects.toThrow(/newer/)
    expect(start).toHaveBeenCalledOnce(); expect(write).not.toHaveBeenCalled()
    await expect(restoreFromCloud(runtime, async () => ({ account: info, snapshot: encodeSave(freshState()) }), write, signal())).rejects.toThrow(/Other tab/)
    expect(start).toHaveBeenCalledTimes(2)
  })
})
describe('explicit cloud client protocol', () => {
  it('sends canonical compact snapshots only on explicit actions and preserves operation IDs', async () => {
    const fetch = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ account: info }), { headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetch)
    const op = { requestId: crypto.randomUUID(), expectedRevision: 0, accountId: info.accountId }, pending = acceptSpin(freshState(), 0, () => .3)
    await cloudSave(op, pending, signal()); await cloudSave(op, pending, signal())
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch.mock.calls[0][0]).toBe('/api/cloud/save')
    const options = fetch.mock.calls[0][1]
    expect(options.credentials).toBe('same-origin'); expect(options.headers['X-Spinner-Request']).toBe('1')
    expect(JSON.parse(options.body)).toEqual({ ...op, reportedAt:expect.any(Number), snapshot: encodeSave(pending) })
    expect(JSON.parse(fetch.mock.calls[1][1].body)).toMatchObject({ ...op, snapshot:encodeSave(pending) })
    await cloudLoad(op, signal()); expect(JSON.parse(fetch.mock.calls[2][1].body)).toEqual({...op,reportedAt:expect.any(Number)})
  })
  it('distinguishes unconfigured hosting, cooldown and server errors without reporting false success', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response('<html>static</html>')).mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: 'cooldown', message: 'Wait', retryAt: 99 } }), { status: 429, headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetch)
    await expect(cloudSession(signal())).rejects.toMatchObject({ code: 'unavailable' })
    await expect(cloudSession(signal())).rejects.toMatchObject({ code: 'cooldown', retryAt: 99 })
    fetch.mockResolvedValueOnce(new Response(JSON.stringify({ available: true, account: { ...info, revision: -1 } }), { headers: { 'Content-Type': 'application/json' } }))
    await expect(cloudSession(signal())).rejects.toMatchObject({ code: 'protocol' })
  })
})


describe('read-only cloud comparison client', () => {
  it('requests preview separately from load and rejects mismatched accounts or invalid balances', async () => {
    const currencies={pies:'1',rotations:'2',scraps:'3',muffins:'4'}
    const fetcher=vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({account:info,currencies})).mockResolvedValueOnce(Response.json({account:{...info,accountId:'223456789012345678'},currencies})).mockResolvedValueOnce(Response.json({account:info,currencies:{...currencies,pies:'NaN'}}))
    vi.stubGlobal('fetch',fetcher)
    expect(await cloudPreview(info.accountId,signal())).toEqual({account:info,currencies})
    expect(fetcher.mock.calls[0][0]).toBe('/api/cloud/preview')
    expect(fetcher.mock.calls[0][1]?.method).toBe('GET')
    await expect(cloudPreview(info.accountId,signal())).rejects.toMatchObject({code:'account_changed'})
    await expect(cloudPreview(info.accountId,signal())).rejects.toMatchObject({code:'protocol'})
  })
})
