import { afterEach, describe, expect, it, vi } from 'vitest'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { UPGRADE, UPGRADE_IDS, V21_UPGRADE_IDS } from '../src/content/upgradeIds'
import type { UpgradeId } from '../src/content/upgradeIds'
import { UPGRADES } from '../src/content/upgrades'
import { freshState, transact, acceptSpin } from '../src/game/engine'
import { encodeSave, decodeSave } from '../src/persistence/codec'
import type { StoredState } from '../src/persistence/codec'
import { SaveRepository } from '../src/persistence/repository'
import { MAX_UPGRADE_CATALOG, readUpgradeCatalog } from '../src/persistence/upgradeCatalog'

afterEach(() => vi.restoreAllMocks())
function funded() {
  const state = freshState()
  state.prestige.feeds=1;state.muffins=state.lifetimeMuffins='1000000000000000'
  state.guide = { step: 14, welcomeDismissed: true }
  state.pies = state.lifetimePies = '1e+30'
  state.rotations = state.lifetimeRotations = '1e+30'
  state.scraps = state.lifetimeScraps = '1e+30'
  return state
}
function purchasedCatalog() {
  let state = funded(), remaining = [...UPGRADES]
  while (remaining.length) {
    const ready = remaining.filter(u => !u.requires || state.upgrades[u.requires] > 0)
    if (!ready.length) throw Error('Catalog prerequisites cannot be purchased')
    for (const definition of ready) state = transact(state, { type: 'buy-global', upgradeId: definition.id, mode: 1 }, () => .3)
    remaining = remaining.filter(u => !ready.includes(u))
  }
  return state
}
function earlierCatalog() {
  const wire = encodeSave(transact(funded(), { type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 1 }))
  wire.upgradeCatalog = wire.upgradeCatalog.filter(id => id !== UPGRADE.autospinInterval)
  delete (wire.upgrades as Partial<typeof wire.upgrades>)[UPGRADE.autospinInterval]
  delete (wire.upgradeSpending as Partial<typeof wire.upgradeSpending>)[UPGRADE.autospinInterval]
  return wire
}
async function storage() {
  const factory = new IDBFactory(), repository = new SaveRepository(factory, 'upgrade-manifest')
  await repository.open()
  const db = await new Promise<IDBDatabase>(resolve => { const r = factory.open('upgrade-manifest', 1); r.onsuccess = () => resolve(r.result) })
  const writePair = (current: unknown, backup: unknown = current) => new Promise<void>((resolve, reject) => {
    const tx = db.transaction('saves', 'readwrite'), store = tx.objectStore('saves')
    store.put(current, 'current'); store.put(backup, 'backup')
    tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error)
  })
  const read = (key: string) => new Promise<unknown>(resolve => { const r = db.transaction('saves').objectStore('saves').get(key); r.onsuccess = () => resolve(r.result) })
  const keys = () => new Promise<IDBValidKey[]>(resolve => { const r = db.transaction('saves').objectStore('saves').getAllKeys(); r.onsuccess = () => resolve(r.result) })
  return { repository, writePair, read, keys, close: () => { db.close(); repository.close() } }
}
describe('upgrade-ID catalog manifests', () => {
  it('purchases every registered upgrade and persists every level and actual payment across a real repository reopen', async () => {
    const state = acceptSpin(purchasedCatalog(), 1000, () => .3), wire = encodeSave(state)
    expect(wire.upgradeCatalog).toEqual(UPGRADE_IDS)
    expect(wire.upgradeCatalog.every(id => /^0\d{5}$/.test(id))).toBe(true)
    for (const id of UPGRADE_IDS) { expect(state.upgrades[id]).toBe(1); expect(Object.keys(state.upgradeSpending[id]).length).toBeGreaterThan(0) }
    const factory = new IDBFactory(), first = new SaveRepository(factory, 'all-upgrades')
    try { await first.save(state, null) } finally { first.close() }
    const reopened = new SaveRepository(factory, 'all-upgrades')
    try {
      const loaded = await reopened.load()
      expect(loaded).toEqual({ kind: 'ready', state })
      if (loaded.kind !== 'ready' || !loaded.state) throw Error('Expected restored progress')
      expect(loaded.state.upgrades).toEqual(state.upgrades)
      expect(loaded.state.upgradeSpending).toEqual(state.upgradeSpending)
      expect(loaded.state.pending).toEqual(state.pending)
    } finally { reopened.close() }
  })
  it('adds only new catalog IDs without a schema bump, preserves existing payments, and canonicalizes once', () => {
    const wire = earlierCatalog(), loaded = decodeSave(wire)
    expect(wire.version).toBe(freshState().version); expect(loaded.version).toBe(wire.version)
    expect(loaded.revision).toBe(wire.revision + 1)
    expect(loaded.upgrades[UPGRADE.tastyPies]).toBe(1)
    expect(loaded.upgradeSpending[UPGRADE.tastyPies]).toEqual({ pies: '5' })
    expect(loaded.upgrades[UPGRADE.autospinInterval]).toBe(0)
    expect(loaded.upgradeSpending[UPGRADE.autospinInterval]).toEqual({})
    expect(loaded.pies).toBe(decodeSave(encodeSave(transact(funded(), { type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 1 }))).pies)
    expect(decodeSave(encodeSave(loaded))).toEqual(loaded)
  })
  it('loads a manifest regardless of catalog order', () => {
    const wire = encodeSave(purchasedCatalog()); wire.upgradeCatalog.reverse()
    expect(decodeSave(wire)).toEqual(purchasedCatalog())
  })
  it.each([undefined, null, {}, [], ['001011', '001011'], ['autospinInterval'], ['00101'], ['__proto__']])('rejects a malformed manifest %j', manifest => {
    const wire = encodeSave(funded()); Object.assign(wire, { upgradeCatalog: manifest })
    expect(() => decodeSave(wire)).toThrow('upgrade catalog')
  })
  it('bounds the manifest and refuses sparse arrays', () => {
    expect(() => readUpgradeCatalog(Array.from({ length: MAX_UPGRADE_CATALOG + 1 }, (_, i) => String(i).padStart(6, '0')))).toThrow()
    expect(() => readUpgradeCatalog(new Array(1))).toThrow()
  })
  it('does not default a missing saved level or payment, or silently discard an extra record', () => {
    const original = encodeSave(purchasedCatalog())
    const level = structuredClone(original); delete (level.upgrades as Partial<typeof level.upgrades>)[UPGRADE.autospinInterval]
    expect(() => decodeSave(level)).toThrow('missing its level')
    const payment = structuredClone(original); delete (payment.upgradeSpending as Partial<typeof payment.upgradeSpending>)[UPGRADE.autospinInterval]
    expect(() => decodeSave(payment)).toThrow('missing its actual spending')
    const extra = structuredClone(original); Object.assign(extra.upgrades, { '001999': 1 })
    expect(() => decodeSave(extra)).toThrow()
  })
  it.each([-1, .5, 19, NaN])('rejects invalid purchased levels instead of clamping or resetting %s', level => {
    const wire = encodeSave(purchasedCatalog()); wire.upgrades[UPGRADE.autospinInterval] = level
    expect(() => decodeSave(wire)).toThrow('Invalid global upgrade levels')
  })
  it('checks seen upgrade metadata against the saved catalog too', () => {
    const wire = earlierCatalog(); wire.guide.seenUpgrades = { [UPGRADE.autospinInterval]: 12 }
    expect(() => decodeSave(wire)).toThrow()
  })
  it('protects snapshots with unknown permanent IDs, including a newer backup', async () => {
    const f = await storage(), current = encodeSave(purchasedCatalog()), future = structuredClone(current)
    future.upgradeCatalog.push('001999' as UpgradeId)
    Object.assign(future.upgrades, { '001999': 7 }); Object.assign(future.upgradeSpending, { '001999': { p: ['7', 0] } })
    try {
      expect(() => decodeSave(future)).toThrow('newer version')
      await f.writePair(future, current); expect(await f.repository.load()).toMatchObject({ kind: 'blocked', checkId: 'SAVE_NEWER' })
      expect(await f.read('current')).toEqual(future)
      await f.writePair(current, future); expect(await f.repository.load()).toMatchObject({ kind: 'blocked', checkId: 'SAVE_NEWER' })
      expect(await f.read('backup')).toEqual(future)
    } finally { f.close() }
  })
  it('migrates schema21 once and archives both purchased originals', async () => {
    const f = await storage(), raw = encodeSave(purchasedCatalog()) as unknown as Record<string, unknown>
    raw.version = 21; delete raw.upgradeCatalog
    raw.guide={step:12,welcomeDismissed:true};raw.upgrades=Object.fromEntries(V21_UPGRADE_IDS.map(id=>[id,(raw.upgrades as Record<string,number>)[id]]));raw.upgradeSpending=Object.fromEntries(V21_UPGRADE_IDS.map(id=>[id,(raw.upgradeSpending as Record<string,unknown>)[id]]))
    expect(Object.keys(raw.upgrades as object)).toHaveLength(V21_UPGRADE_IDS.length)
    try {
      await f.writePair(raw); const loaded = await f.repository.load()
      expect(loaded).toMatchObject({ kind: 'ready', state: { version:freshState().version, revision: Number(raw.revision) + 5 } })
      expect(await f.read('pre-upgrade-manifest-v22')).toEqual({ current: raw, backup: raw })
      expect(await f.repository.load()).toEqual(loaded)
    } finally { f.close() }
  })
  it('rolls back a failed same-schema expansion, retries safely, and archives once across concurrent loads', async () => {
    const f = await storage(), raw = earlierCatalog()
    try {
      await f.writePair(raw)
      const put = IDBObjectStore.prototype.put
      const failure = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
        if (key === 'backup') throw Error('fixture failed backup'); return put.call(this, value, key)
      })
      try { await expect(f.repository.load()).rejects.toThrow('fixture failed backup') } finally { failure.mockRestore() }
      expect(await f.read('current')).toEqual(raw); expect(await f.read('backup')).toEqual(raw)
      expect((await f.keys()).filter(k => String(k).startsWith('pre-upgrade-catalog:'))).toHaveLength(0)
      const [a, b] = await Promise.all([f.repository.load(), f.repository.load()]); expect(a).toEqual(b)
      const archives = (await f.keys()).filter(k => String(k).startsWith('pre-upgrade-catalog:'))
      expect(archives).toHaveLength(1); expect(await f.read(String(archives[0]))).toEqual({ current: raw, backup: raw })
      expect((await f.read('current') as StoredState).upgradeCatalog).toContain(UPGRADE.autospinInterval)
      expect(await f.repository.load()).toEqual(a)
    } finally { f.close() }
  })
  it('does not overwrite a damaged same-schema snapshot with zeroed upgrades', async () => {
    const f = await storage(), current = encodeSave(purchasedCatalog()), broken = structuredClone(current)
    delete (broken.upgrades as Partial<typeof broken.upgrades>)[UPGRADE.autospinInterval]
    try {
      await f.writePair(broken, current)
      expect(await f.repository.load()).toMatchObject({ kind: 'recovery', checkId: 'UPGRADE_SCHEMA', backup: purchasedCatalog() })
      expect(await f.read('current')).toEqual(broken)
    } finally { f.close() }
  })
  it('refuses to overflow the write revision during catalog expansion', () => {
    const wire = earlierCatalog(); wire.revision = Number.MAX_SAFE_INTEGER
    expect(() => decodeSave(wire)).toThrow('revision cannot advance safely')
  })
})
