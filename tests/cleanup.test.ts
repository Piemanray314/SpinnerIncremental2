import { UPGRADE } from '../src/content/upgradeIds'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { acceptSpin, freshState, settleSpin, transact } from '../src/game/engine'
import { createSlot } from '../src/game/entities'
import { notifyOwned, screenUnread, unread } from '../src/game/notifications'
import { globalCost, wheelCost } from '../src/game/costs'
import { SLOT_COLORS } from '../src/content/slotColors'
import { breakdownOptions, formatNumber } from '../src/presentation/numbers'
import { decodeArchivedSave as decodeSave, encodeSave } from '../src/persistence/codec'
import { validateSave } from '../src/persistence/schema'
import { SaveRepository } from '../src/persistence/repository'
import { GameController } from '../src/runtime/controller'
import { Inventory } from '../src/ui/Inventory'
import { BuildEditor } from '../src/ui/BuildEditor'
import { ItemTabs } from '../src/ui/ItemTabs'
import type { GameState } from '../src/game/types'

const old = JSON.parse(readFileSync(new URL('./fixtures/v6.json', import.meta.url), 'utf8')) as Record<'fresh' | 'pending' | 'completed', Record<string, unknown>>
afterEach(() => vi.restoreAllMocks())
function funded() { const s = freshState();s.guide.step=10; s.pies = s.lifetimePies = '100000'; s.rotations = s.lifetimeRotations = '100000'; return s }
const grant = (s = funded()) => transact(s, { type: 'buy-global', upgradeId: UPGRADE.anotherOne, mode: 1 })
const automaticState = () => transact(funded(), { type: 'buy-global', upgradeId: UPGRADE.infiniteEnergyGlitch, mode: 1 })

describe('approved cleanup and balancing', () => {
  it('starts wheels at zero, costs 100 times the floored individual price, and leaves global prices intact', () => {
    const s = freshState()
    expect(s.wheels[0].level).toBe(0)
    expect([0, 1, 2, 3].map(level => wheelCost(level).rotations)).toEqual(['400', '1100', '3900', '12500'])
    expect(globalCost(UPGRADE.powerWheels, 0)).toEqual({ rotations: '100' })
    expect(globalCost(UPGRADE.fasterWheels, 0)).toEqual({ pies: '1' })
    const result = settleSpin(acceptSpin(s, 0, () => 0.3), 3000)
    expect(result.pies).toBe('3'); expect(result.last!.landings[0].critical.chance).toBe(0)
    expect(validateSave(result)).toEqual(result)
  })
  it('gives owned slots the ten-color palette with two brown/two white starters', () => {
    const s = freshState()
    expect(Object.keys(SLOT_COLORS)).toEqual(['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'white', 'gray', 'black', 'brown'])
    expect(s.slots.slice(0, 4).map(slot => slot.color)).toEqual(['brown', 'white', 'brown', 'white'])
    expect(s.slots[4].color).toBe('brown')
    const next = transact(grant(), { type: 'buy-global', upgradeId: UPGRADE.multipliers, mode: 1 })
    expect(next.slots.slice(-2).map(slot => slot.color)).toEqual(['green', 'blue'])
    expect(SLOT_COLORS.white).not.toBe('#ffffff'); expect(SLOT_COLORS.black).not.toBe('#000000')
    expect(decodeSave(encodeSave(next))).toEqual(next)
  })
  it('uses six significant digits below a million and three from a million, without changing stored values', () => {
    for (const [input, expected] of [['12345.6789', '12345.7'], ['0.0123456789', '0.0123457'], ['1234567.89', '1.23e+6'], ['999999.9', '1.00000e+6'], ['0', '0'], ['1.0000001', '≈1']]) expect(formatNumber(input, breakdownOptions(input))).toBe(expected)
    const s = acceptSpin(funded(), 0, () => 0.314159), before = encodeSave(s)
    formatNumber(s.pending!.rotations.value, breakdownOptions(s.pending!.rotations.value))
    expect(encodeSave(s)).toEqual(before)
  })
  it('replaces spare acquisition UI with exact one-time Slotcha and automation unlocks', () => {
    expect(globalCost(UPGRADE.spinningForSlots, 0)).toEqual({ pies: '10000' })
    expect(globalCost(UPGRADE.infiniteEnergyGlitch, 0)).toEqual({ rotations: '10000' })
    const s = transact(funded(), { type: 'buy-global', upgradeId: UPGRADE.spinningForSlots, mode: 'max' },()=>.3)
    expect(s.pies).toBe('90000'); expect(s.upgradeSpending[UPGRADE.spinningForSlots]).toEqual({ pies: '10000' })
    expect(screenUnread(s, 'Slotcha')).toBe(true)
    expect(transact(s, { type: 'seen-slotcha' }).notifications.slotcha).toBe(false)
    expect(() => transact(s, { type: 'buy-global', upgradeId: UPGRADE.spinningForSlots, mode: 1 },()=>.3)).toThrow(/Maximum/)
    expect(() => transact(funded(), { type: 'automatic', enabled: true })).toThrow(/Unlock/)
    const auto = automaticState()
    expect(auto.rotations).toBe('90000'); expect(auto.automatic).toBe(false)
    const html = renderToStaticMarkup(createElement(Inventory, { state: s, disabled: false, action() {}, selection: null, select() {} }))
    expect(html).not.toContain('Buy Pie Slot'); expect(html).toContain('collection-panel')
    const build = renderToStaticMarkup(createElement(BuildEditor, { state: grant(), disabled: false, action() {}, openItem() {} }))
    expect(build).toContain('collection-panel'); expect(build).toContain('Build Category')
  })
})

describe('hierarchical saved new-item notifications', () => {
  it('keeps each parent until its item sources are acknowledged, independently in Inventory and Build', () => {
    let s = grant()
    expect(s.notifications.inventoryWheels).toEqual(['add']); expect(s.notifications.inventorySlots).toEqual(['s6'])
    expect(s.notifications.buildWheels).toEqual(['add']); expect(s.notifications.buildSlots).toEqual(['s6'])
    s = transact(s, { type: 'seen-item', group: 'inventoryWheels', id: 'add' })
    expect(unread(s, 'inventoryWheels')).toBe(false); expect(screenUnread(s, 'Inventory')).toBe(true)
    expect(screenUnread(s, 'Build')).toBe(true)
    s = transact(s, { type: 'seen-item', group: 'inventorySlots', id: 's6' })
    expect(screenUnread(s, 'Inventory')).toBe(false); expect(screenUnread(s, 'Build')).toBe(true)
    s = transact(s, { type: 'seen-item', group: 'buildWheels', id: 'add' })
    expect(screenUnread(s, 'Build')).toBe(true)
    s = transact(s, { type: 'seen-item', group: 'buildSlots', id: 's6' })
    expect(screenUnread(s, 'Build')).toBe(false)
    expect(decodeSave(encodeSave(s))).toEqual(s)
  })
  it('hides notifications without forgetting unread sources and permits acknowledgement during a spin', () => {
    const s = grant(), hidden = transact(s, { type: 'notifications', enabled: false })
    expect(screenUnread(hidden, 'Inventory')).toBe(false); expect(hidden.notifications).toEqual(s.notifications)
    const on = transact(hidden, { type: 'notifications', enabled: true })
    expect(screenUnread(on, 'Inventory')).toBe(true)
    const pending = acceptSpin(on, 0, () => 0.3), seen = transact(transact(pending, { type: 'seen-item', group: 'buildWheels', id: 'add' }),{type:'seen-item',group:'buildSlots',id:'s6'})
    expect(seen.pending).toEqual(pending.pending); expect(screenUnread(seen, 'Build')).toBe(false)
  })
  it('notifies both item contexts for a freestanding slot without adding a roll mechanic', () => {
    const s = freshState(), slot = createSlot('s6', 'pie1'); s.nextSlot = 7; s.slots.push(slot); s.inventory.push(slot.id)
    notifyOwned(s, [slot.id], []); notifyOwned(s, [slot.id], [])
    expect(s.notifications.inventorySlots).toEqual(['s6']); expect(s.notifications.buildSlots).toEqual(['s6'])
    const html = renderToStaticMarkup(createElement(ItemTabs, { state: s, context: 'Inventory', kind: 'slot', select() {} }))
    expect(html).toContain('New Items'); expect(html.match(/class="new-badge"/g)).toHaveLength(1)
    const corrupt = structuredClone(s); corrupt.notifications.inventorySlots.push('missing')
    expect(() => validateSave(corrupt)).toThrow(/unread/)
  })
})

async function setup(state: GameState = automaticState()) {
  const factory = new IDBFactory(), repo = new SaveRepository(factory, 'cleanup-runtime')
  await repo.save(state, null)
  let mono = 0, wall = 100000
  const clock = { mono: () => mono, wall: () => wall }
  const game = new GameController(repo, clock, () => 0.3)
  await game.activate()
  return { game, repo, clock, advance: (ms: number) => { mono += ms; wall += ms } }
}
describe('automatic spinning uses existing accepted-spin/save guards', () => {
  it('measures the next delay from successful result persistence, including slow storage', async () => {
    const { game, repo, advance } = await setup(transact(automaticState(), { type: 'automatic', enabled: true }))
    let finishSave!: () => void
    const held = new Promise<void>(resolve => { finishSave = resolve }), persist = repo.save.bind(repo)
    let finishing: Promise<void> | undefined
    try {
      advance(10000); await game.tick()
      vi.spyOn(repo, 'save').mockImplementation(async (state, revision) => { if (state.settled) await held; await persist(state, revision) })
      advance(3000); finishing = game.tick()
      expect(game.getSnapshot().busy).toBe(true)
      advance(10000); await game.tick(); expect(game.getSnapshot().state!.accepted).toBe(1)
      finishSave(); await finishing
      advance(9999); await game.tick(); expect(game.getSnapshot().state!.accepted).toBe(1)
      advance(1); await game.tick(); expect(game.getSnapshot().state!.accepted).toBe(2)
    } finally { finishSave(); await finishing; await game.release(); repo.close() }
  })
  it('resumes one accepted automatic spin across a long absence without catching up more spins', async () => {
    const pending = acceptSpin(transact(automaticState(), { type: 'automatic', enabled: true }), 100000, () => 0.3)
    const { game, repo, clock, advance } = await setup(pending)
    try {
      await game.release(); advance(86400000)
      const reloaded = new GameController(repo, clock, () => 0.3)
      await reloaded.activate(); await reloaded.tick()
      expect(reloaded.getSnapshot().state!.settled).toBe(1); expect(reloaded.getSnapshot().state!.accepted).toBe(1)
      await reloaded.tick(); expect(reloaded.getSnapshot().state!.accepted).toBe(1)
      advance(10000); await reloaded.tick(); expect(reloaded.getSnapshot().state!.accepted).toBe(2)
      await reloaded.release()
    } finally { repo.close() }
  })
  it('starts in Manual, waits the full default ten seconds, and repeats only after the prior result commits', async () => {
    const { game, repo, advance } = await setup()
    try {
      advance(10000); await game.tick(); expect(game.getSnapshot().state!.accepted).toBe(0)
      await game.action({ type: 'automatic', enabled: true })
      advance(9999); await game.tick(); expect(game.getSnapshot().state!.accepted).toBe(0)
      advance(1); await Promise.all([game.tick(), game.tick(), game.spin()]); expect(game.getSnapshot().state!.accepted).toBe(1)
      advance(2999); await game.tick(); expect(game.getSnapshot().state!.settled).toBe(0)
      advance(1); await game.tick(); expect(game.getSnapshot().state!.settled).toBe(1)
      advance(9999); await game.tick(); expect(game.getSnapshot().state!.accepted).toBe(1)
      advance(1); await game.tick(); expect(game.getSnapshot().state!.accepted).toBe(2)
      await game.action({ type: 'automatic', enabled: false })
      advance(3000); await game.tick(); advance(1000000); await game.tick()
      expect(game.getSnapshot().state!.settled).toBe(2); expect(game.getSnapshot().state!.accepted).toBe(2)
    } finally { await game.release(); repo.close() }
  })
  it('waits a fresh delay after reload and stops scheduling when control is released', async () => {
    const state = transact(automaticState(), { type: 'automatic', enabled: true })
    const { game, repo, clock, advance } = await setup(state)
    try {
      advance(86400000)
      await game.release()
      const next = new GameController(repo, clock, () => 0.3)
      await next.activate(); await next.tick(); expect(next.getSnapshot().state!.accepted).toBe(0)
      advance(10000); await next.tick(); expect(next.getSnapshot().state!.accepted).toBe(1)
      await next.release(); advance(999999); await next.tick(); expect(next.getSnapshot().state!.settled).toBe(0)
    } finally { repo.close() }
  })
  it('pauses after failed automatic acceptance without repeatedly trying or earning anything', async () => {
    const { game, repo, advance } = await setup(transact(automaticState(), { type: 'automatic', enabled: true }))
    try {
      const save = vi.spyOn(repo, 'save').mockRejectedValue(new DOMException('Storage fixture', 'QuotaExceededError'))
      advance(10000); await game.tick(); expect(game.getSnapshot().mode).toBe('error')
      expect(game.getSnapshot().state!.accepted).toBe(0)
      advance(10000); await game.tick(); await game.tick(); expect(save).toHaveBeenCalledTimes(1)
    } finally { await game.release(); repo.close() }
  })
})

describe('non-destructive Level-0/schema-7 transition', () => {
  it('preserves actual old payments and accepted results captured by the unchanged prior engine', () => {
    const s = decodeSave(old.pending)
    expect(s.version).toBe(freshState().version); expect(s.rulesRevision).toBe('rules-4')
    expect(s.wheels[0]).toMatchObject({ level: 1, priceRevision: 'wheel-1', lastUpgradeCost: '3' })
    expect(s.pies).toBe('695'); expect(s.rotations).toBe('997')
    expect(s.upgrades[UPGRADE.tastyPies]).toBe(3); expect(s.upgradeSpending[UPGRADE.tastyPies]).toEqual({ pies: '305' })
    expect(decodeSave(encodeSave(s)).pending).toEqual(s.pending)
    expect(s.upgrades[UPGRADE.spinningForSlots]).toBe(0); expect(s.upgrades[UPGRADE.infiniteEnergyGlitch]).toBe(0)
    expect(s.notifications.inventorySlots).toEqual([]); expect(s.showNotifications).toBe(true); expect(s.automatic).toBe(false)
    const done = settleSpin(s, 3000)
    expect(done.pies).toBe('719'); expect(settleSpin(done, 99999)).toBe(done)
    const leveled = transact({...done,rotations:'2000',lifetimeRotations:'3000'}, { type: 'upgrade-wheel', wheelId: 'main' })
    expect(leveled.wheels[0]).toMatchObject({ level: 2, priceRevision: 'wheel-6', lastUpgradeCost: '1100' })
    expect(decodeSave(encodeSave(leveled))).toEqual({ ...leveled, last: null })
    const history = decodeSave(old.completed)
    expect(history.last).toBeNull(); expect(encodeSave(history)).not.toHaveProperty('last')
  })
  it('defaults only demonstrably zero original refund metadata and refuses malformed old levels', () => {
    const wire = structuredClone(old.fresh); delete wire.creditedRefunds
    const s = decodeSave(wire)
    expect(s.creditedRefunds).toEqual({}); expect(s.wheels[0].level).toBe(0)
    const invalid = structuredClone(old.fresh)
    ;(invalid.wheels as { level: number }[])[0].level = 0
    expect(() => decodeSave(invalid)).toThrow(/previous wheel level/)
    expect(() => decodeSave({ ...old.fresh, version: 99 })).toThrow(/newer/)
    const future = encodeSave(acceptSpin(freshState(), 0, () => 0.3))
    Object.assign(future.pending!, {v:21})
    expect(() => decodeSave(future)).toThrow(/newer/)
  })
  it('archives/reset pre-guide current/backup atomically and retries without resetting again', async () => {
    const factory = new IDBFactory(), repo = new SaveRepository(factory, 'schema-seven'); await repo.open()
    const db = await new Promise<IDBDatabase>(resolve => { const r = factory.open('schema-seven', 1); r.onsuccess = () => resolve(r.result) })
    const put = (key: string, value: unknown) => new Promise<void>(resolve => { const tx = db.transaction('saves', 'readwrite'); tx.objectStore('saves').put(value, key); tx.oncomplete = () => resolve() })
    const read = (key: string) => new Promise<unknown>(resolve => { const tx = db.transaction('saves'), r = tx.objectStore('saves').get(key); tx.oncomplete = () => resolve(r.result) })
    try {
      await put('current', old.pending); await put('backup', old.fresh)
      const originalPut = IDBObjectStore.prototype.put
      const failure = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function(this: IDBObjectStore, value, key) { if (key === 'backup') throw new Error('Migration write fixture'); return originalPut.call(this, value, key) })
      try { await expect(repo.load()).rejects.toThrow(/Migration write fixture/) } finally { failure.mockRestore() }
      expect(await read('current')).toEqual(old.pending); expect(await read('backup')).toEqual(old.fresh)
      expect((await repo.load()).kind).toBe('ready')
      expect(await read('pre-guide-reset-v13')).toEqual({ current: old.pending, backup: old.fresh })
      const wire = await read('current'); expect((await repo.load()).kind).toBe('ready'); expect(await read('current')).toEqual(wire)
      expect((await read('backup') as { version: number }).version).toBe(freshState().version)
    } finally { repo.close(); db.close() }
  })
})
