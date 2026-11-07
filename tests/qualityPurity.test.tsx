import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { intrinsicSlotValue, slotPriceAt, wheelPriceAt, capacityFor, validItemRating } from '../src/game/itemMath'
import { freshState, acceptSpin, settleSpin, transact } from '../src/game/engine'
import { createSlot, createWheel, slotCapacity } from '../src/game/entities'
import { wheelMultiplier } from '../src/game/trace'
import { encodeSave, decodeSave } from '../src/persistence/codec'
import { SaveRepository } from '../src/persistence/repository'
import { buildFocus } from '../src/ui/itemSelection'
import { BuildEditor } from '../src/ui/BuildEditor'
import { ItemThumbnail } from '../src/ui/ItemThumbnail'
import { Shop } from '../src/ui/Shop'
import { fullBuild } from './fixtures/build'
import v8 from './fixtures/v8.json'

describe('quality/purity formulas from independent worked values', () => {
  it('uses floor inside the growth term and keeps base/type factors separate', () => {
    expect(intrinsicSlotValue('3', 'resource', 1, 1)).toBe('3')
    expect(intrinsicSlotValue('3', 'resource', 6, 1)).toBe('18') // floor(6 ×1.05^1.55)=6.
    expect(intrinsicSlotValue('3', 'resource', 1, 16)).toBe('768') // 16^(16/8)=256.
    expect(intrinsicSlotValue('2', 'add', 1, 1)).toBe('2.4')
    expect(intrinsicSlotValue('2', 'multiply', 1, 1)).toBe('2.4')
    expect(intrinsicSlotValue('2', 'add', 1, 16)).toBe('1640.4') // 2 +(16×2/5)×256.
    expect(intrinsicSlotValue('2', 'multiply', 1, 16)).toBe('1640.4')
  })
  it('floors prices before applying the existing wheel ×100', () => {
    expect(slotPriceAt(1, '4', 1, 1)).toBe('2')
    expect(slotPriceAt(4, '9', 4, 9)).toBe('15')
    expect(wheelPriceAt(0, '1', 1, 1)).toBe('300')
    expect(wheelPriceAt(0, '2', 20, 1)).toBe('400') // floor(3√2)×100, not floor(300√2).
    expect(wheelPriceAt(1, '1', 1, 1)).toBe('400')
    expect(wheelPriceAt(2, '4', 4, 9)).toBe('2300')
    expect(Number(wheelPriceAt(10, '1', 1, 20))).toBeLessThan(Number(wheelPriceAt(10, '1', 20, 1)))
  })
  it('uses log10, clamps capacity to one, and covers support logarithm boundaries', () => {
    expect(capacityFor('100', 'resource', 4, 9)).toBe(12)
    expect(capacityFor('102', 'add', 4, 9)).toBe(24)
    expect(capacityFor('102', 'multiply', 4, 9)).toBe(48)
    for (const kind of ['resource', 'add', 'multiply'] as const) for (const base of ['1', '2', '2.5', '3']) expect(capacityFor(base, kind, 1, 1)).toBe(1)
    expect(capacityFor('2', 'multiply', 20, 20)).toBe(20)
    expect(slotCapacity(createSlot('s8', 'pie3'))).toBe(1)
  })
  it('separates Resource and Support wheel scaling and keeps modifier previews neutral', () => {
    expect(wheelMultiplier(2, 'Resource')).toBe('4')
    expect(wheelMultiplier(2, 'Support')).toBe('1.96')
    expect(wheelMultiplier(50, 'Modifier')).toBe('1')
  })
  it.each([0, 21, -1, 1.5, NaN, Infinity, '1', null])('rejects invalid owned rating %s', value => {
    expect(validItemRating(value)).toBe(false)
    expect(() => slotPriceAt(1, '1', value as number, 1)).toThrow(/Quality/)
  })
  it('requires valid item levels and positive bases without producing free invalid quotes', () => {
    expect(() => slotPriceAt(0, '1', 1, 1)).toThrow(/level/)
    expect(() => wheelPriceAt(-1, '1', 1, 1)).toThrow(/level/)
    expect(() => intrinsicSlotValue('0', 'resource', 1, 1)).toThrow(/positive/)
  })
})

describe('preserved schema-8 progress and frozen accepted interpretation', () => {
  it('adds quality/purity and default Hide Maxed without resetting purchased state or changing an accepted reward', () => {
    const original = structuredClone(v8.pending), state = decodeSave(original)
    expect(state.version).toBe(11); expect(state.revision).toBe(v8.pending.revision + 3)
    expect(state.hideMaxed).toBe(true)
    expect(state.slots.every(s => s.quality === 1 && s.purity === 1)).toBe(true)
    expect(state.wheels.every(w => w.quality === 1 && w.purity === 1 && w.level === 1 && w.lastUpgradeCost === '200' && w.priceRevision === 'wheel-2')).toBe(true)
    expect(state.loadout).toEqual(v8.pending.loadout)
    expect(state.pending?.pies.value).toBe('40')
    expect(original).toEqual(v8.pending)
    const done = settleSpin(decodeSave(encodeSave(state)), 3000)
    expect(done.pies).toBe('40'); expect(settleSpin(done, 99999)).toBe(done)
    expect(acceptSpin(done, 5000, () => .3).pending?.pies.value).toBe('31.4496')
  })
  it('persists Hide Maxed independently of Shop mounting and survives new encoding round trips', () => {
    const fresh = freshState(); expect(fresh.hideMaxed).toBe(true)
    const state = decodeSave(encodeSave(transact(fresh, { type: 'hide-maxed', enabled: false })))
    expect(state.hideMaxed).toBe(false)
    const html = renderToStaticMarkup(<Shop state={state} disabled={false} action={() => {}} openInventory={() => {}} />)
    expect(html).toContain('Hide Maxed: Off')
    expect(decodeSave(encodeSave({ ...state, hideMaxed: true })).hideMaxed).toBe(true)
  })
  it('round-trips all current attributes/frozen inputs and refuses out-of-range or missing new fields', () => {
    const state = fullBuild(); state.slots[0].quality = 20; state.slots[0].purity = 20; state.wheels[0].quality = 20; state.wheels[0].purity = 20
    state.wheels[0].slots[0]=null;state.inventory.push(state.slots[0].id)
    const pending = acceptSpin(state, 1000, () => 0), wire = encodeSave(pending)
    expect(decodeSave(wire)).toEqual(pending)
    for (const invalid of [0, 21, -1, 1.5]) {
      const slot = structuredClone(wire); slot.slots[0].q = invalid
      expect(() => decodeSave(slot)).toThrow(/quality\/purity/)
      const wheel = structuredClone(wire); wheel.wheels[0].u = invalid
      expect(() => decodeSave(wheel)).toThrow(/quality\/purity/)
      const frozen = structuredClone(wire); frozen.pending!.l[0].q![2] = invalid
      expect(() => decodeSave(frozen)).toThrow(/quality\/purity/)
    }
    const missing = structuredClone(wire); delete (missing.slots[0] as { q?: number }).q
    expect(() => decodeSave(missing)).toThrow()
  })
})

describe('Build focus and common item previews', () => {
  it('selects the mounted slot and its inactive owned wheel without activating or moving either', () => {
    const state = fullBuild(); state.loadout.supportWheelIds = []
    const before = structuredClone(state), selection = { kind: 'slot' as const, id: 's6' }
    expect(buildFocus(state, selection)).toMatchObject({ kind: 'slot', wheelId: 'add', position: 0, inventoryId: 's6' })
    const html = renderToStaticMarkup(<BuildEditor state={state} disabled={false} action={() => {}} openItem={() => {}} selection={selection} />)
    expect(html).toContain('Select position 1: +3.36')
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('Addition Slot') // Available filter reset so the mounted source is present.
    expect(state).toEqual(before)
  })
  it('focuses unused slots without auto-selecting or replacing a wheel position', () => {
    const state = fullBuild()
    expect(buildFocus(state, { kind: 'slot', id: 's5' })).toMatchObject({ wheelId: 'main', position: null, inventoryId: 's5' })
    expect(buildFocus(state, { kind: 'wheel', id: 'multiply' })).toMatchObject({ kind: 'wheel', wheelId: 'multiply', ownedWheelId: 'multiply' })
    expect(createWheel('new', 'add-frame')).toMatchObject({ quality: 1, purity: 1, level: 0 })
  })
  it('puts quality/purity in both shared previews and omits wheel tiers', () => {
    const slot = renderToStaticMarkup(<ItemThumbnail color="#abcdef" quality={4} purity={9} tier={2} />)
    const wheel = renderToStaticMarkup(<ItemThumbnail color="#abcdef" quality={4} purity={9} wheel />)
    expect(slot).toContain('Tier: 2'); expect(slot).toContain('Quality: 4'); expect(slot).toContain('Purity: 9')
    expect(wheel).not.toContain('Tier:'); expect(wheel).toContain('Quality: 4'); expect(wheel).toContain('Purity: 9')
  })
})

async function records(factory: IDBFactory, work: (store: IDBObjectStore) => void) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => { const r = factory.open('ratings', 1); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
  try { await new Promise<void>((resolve, reject) => { const tx = db.transaction('saves', 'readwrite'); work(tx.objectStore('saves')); tx.oncomplete = () => resolve(); tx.onabort = () => reject(tx.error) }) } finally { db.close() }
}
async function record(factory: IDBFactory, key: string) {
  let request: IDBRequest
  await records(factory, store => { request = store.get(key) })
  return request!.result as unknown
}
describe('atomic rating/preference checkpoint migration and local diagnostics', () => {
  it('archives both schema-8 checkpoints, upgrades them together, and never repeats the transition', async () => {
    const factory = new IDBFactory(), repository = new SaveRepository(factory, 'ratings')
    await repository.open()
    await records(factory, store => { store.put(v8.pending, 'current'); store.put(v8.fresh, 'backup') })
    try {
      const first = await repository.load()
      expect(first).toEqual({ kind: 'ready', state: decodeSave(v8.pending) })
      expect(await record(factory, 'pre-rules-migration')).toEqual({ current: v8.pending, backup: v8.fresh })
      expect(await record(factory, 'current')).toEqual(encodeSave(decodeSave(v8.pending)))
      expect(await record(factory, 'backup')).toEqual(encodeSave(decodeSave(v8.fresh)))
      expect(await repository.load()).toEqual(first)
      const done = settleSpin(decodeSave(await record(factory, 'current')), 99999)
      await repository.save(done, decodeSave(v8.pending).revision)
      expect((await repository.load())).toEqual({ kind: 'ready', state: { ...done, last: null } })
      expect(done.pies).toBe('40')
    } finally { repository.close() }
  })
  it('rolls back all migration writes on storage failure, preserving both original saves', async () => {
    const factory = new IDBFactory(), repository = new SaveRepository(factory, 'ratings')
    await repository.open()
    await records(factory, store => { store.put(v8.pending, 'current'); store.put(v8.fresh, 'backup') })
    const original = IDBObjectStore.prototype.put
    const fault = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
      if (key === 'backup') throw new DOMException('Simulated rating migration failure', 'QuotaExceededError')
      return original.call(this, value, key)
    })
    try { await expect(repository.load()).rejects.toThrow('Simulated rating migration failure') } finally { fault.mockRestore(); repository.close() }
    expect(await record(factory, 'current')).toEqual(v8.pending)
    expect(await record(factory, 'backup')).toEqual(v8.fresh)
    expect(await record(factory, 'pre-rules-migration')).toBeUndefined()
  })
  it('protects a schema-8 backup containing an unknown newer interpretation', async () => {
    const factory = new IDBFactory(), repository = new SaveRepository(factory, 'ratings')
    await repository.open()
    const backup = structuredClone(v8.pending); backup.pending.v = 8
    await records(factory, store => { store.put(v8.fresh, 'current'); store.put(backup, 'backup') })
    try {
      expect(await repository.load()).toMatchObject({ kind: 'blocked', checkId: 'SAVE_NEWER' })
      expect(await record(factory, 'current')).toEqual(v8.fresh)
      expect(await record(factory, 'backup')).toEqual(backup)
    } finally { repository.close() }
  })
  it('records out-of-range ratings as local inconsistency and recovers a whole valid checkpoint', async () => {
    const factory = new IDBFactory(), repository = new SaveRepository(factory, 'ratings')
    await repository.open()
    const malformed = encodeSave(freshState()); malformed.slots[0].q = 21
    await records(factory, store => { store.put(malformed, 'current'); store.put(v8.pending, 'backup') })
    try {
      expect(await repository.load()).toMatchObject({ kind: 'recovery', checkId: 'ITEM_QUALITY_PURITY', backup: { version: 11 } })
      expect(await record(factory, 'current')).toEqual(malformed)
      expect(await record(factory, 'integrity-diagnostic')).toEqual({ checkId: 'ITEM_QUALITY_PURITY', context: 'Local item inconsistency; no account flag or cheating conclusion.' })
      await repository.recover()
      expect(await record(factory, 'quarantine')).toEqual(malformed)
      expect(await record(factory, 'current')).toEqual(await record(factory, 'backup'))
      expect(await repository.load()).toEqual({ kind: 'ready', state: decodeSave(v8.pending) })
    } finally { repository.close() }
  })
})
