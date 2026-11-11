import { afterEach, describe, it, expect, vi } from 'vitest'
import { IDBFactory,IDBKeyRange } from 'fake-indexeddb'
import { freshState, acceptSpin, settleSpin, transact } from '../src/game/engine'
import { consistencyChecks } from '../src/game/consistency'
import { encodeSave, decodeSave } from '../src/persistence/codec'
import { SaveRepository } from '../src/persistence/repository'
import {
  prepareCloudAttempt,
  readCloudAttempt,
  clearCloudAttempt,
  CLOUD_ATTEMPT,
} from '../src/persistence/cloudAttempt'
import { pruneRedundantArchives } from '../src/persistence/archiveRetention'
import { checkReportedAt, MAX_FUTURE_REPORT_MS } from '../server/cloud/timestamps'
import { readProfileMetadata } from '../server/cloud/players'
import { cloudDatabase } from './fixtures/cloudDatabase'
import { seekWheelAnimation } from '../src/ui/wheelAnimation'
import { nextRevision } from '../src/game/revision'
import { UPGRADE } from '../src/content/upgradeIds'
import { fullBuild, payingRandom } from './fixtures/build'
import type { CloudEnv } from '../server/cloud/types'
afterEach(() => {vi.restoreAllMocks();vi.unstubAllGlobals()})
describe('conservative report timestamps', () => {
  it('accepts legacy, old offline and clock-change reports, including the future grace boundary', () => {
    for (const value of [undefined, 0, 1, 10000, 10000 + MAX_FUTURE_REPORT_MS])
      expect(() => checkReportedAt(value, 10000)).not.toThrow()
    expect(() => checkReportedAt(10, 100000000)).not.toThrow()
  })
  it('rejects malformed timestamps and reports beyond the grace period without account flags', () => {
    for (const value of [null, '1000', -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])
      expect(() => checkReportedAt(value, 10000)).toThrow()
    expect(() => checkReportedAt(10000 + MAX_FUTURE_REPORT_MS + 1, 10000)).toThrow(/clock/)
  })
})
describe('local logical consistency observations', () => {
  it('accepts ordinary accepted/settled gameplay and exact decimal funding', () => {
    let s = freshState()
    expect(consistencyChecks(s)).toEqual([])
    for (let i = 0; i < 20; i++) {
      s = settleSpin(
        acceptSpin(s, i * 10000, () => 0.3),
        3000,
      )
      expect(consistencyChecks(s)).toEqual([])
    }
    s.pies = '0'
    s.lifetimePies = '5'
    s.upgradeSpending[UPGRADE.tastyPies] = { pies: '5' }
    expect(consistencyChecks(s)).toEqual([])
  })
  it('records only impossible aggregate commitments, settlement earnings and combo counts', () => {
    const s = freshState()
    s.pies = '5'
    s.lifetimePies = '5'
    s.upgradeSpending[UPGRADE.tastyPies] = { pies: '5' }
    s.wheels[0].combo.count = 1
    expect(consistencyChecks(s)).toEqual(
      expect.arrayContaining([
        'FUNDING_PIES',
        'EARNINGS_WITHOUT_SETTLEMENT',
        'COMBO_SETTLEMENT_COUNT',
      ]),
    )
    s.creditedRefunds.pies = '5'
    expect(consistencyChecks(s)).not.toContain('FUNDING_PIES')
  })
  it('rejects a valid arithmetic pending snapshot whose owned identity or active order changed', () => {
    const state = acceptSpin(fullBuild(), 1000, payingRandom()),
      before = encodeSave(state)
    state.pending!.landings[0].wheelId = 'not-owned'
    expect(() => encodeSave(state)).toThrow(/identities/)
    expect(() => settleSpin(state, 4000)).toThrow(/identities/)
    const order = decodeSave(before)
    order.loadout.supportWheelIds.reverse()
    expect(() => encodeSave(order)).toThrow(/identities/)
    expect(decodeSave(before).pending).not.toBeNull()
  })
  it('allows upgrades and renamed/retired frozen content during accepted Play', () => {
    const state = acceptSpin(fullBuild(), 1000, payingRandom())
    const l = state.pending!.landings[0]
    l.wheelName = 'Old Wheel'
    l.slotDefinitionId = 'retired'
    l.wheelDefinitionId = 'retired'
    const loaded = decodeSave(encodeSave(state)).pending!
    expect(loaded.pies.value).toBe(state.pending!.pies.value)
    expect(loaded.landings[0]).toMatchObject({
      wheelName: 'Old Wheel',
      slotDefinitionId: 'retired',
      wheelDefinitionId: 'retired',
    })
  })
  it('cannot advance identity counters beyond safe integers', () => {
    expect(nextRevision(Number.MAX_SAFE_INTEGER - 1)).toBe(Number.MAX_SAFE_INTEGER)
    expect(() =>
      transact(
        { ...freshState(), revision: Number.MAX_SAFE_INTEGER },
        { type: 'hide-maxed', enabled: false },
      ),
    ).toThrow(/revision/)
  })
})
describe('metadata-only account reads', () => {
  it('returns accurate has-save status while excluding both private payloads from the SELECT', async () => {
    const f = cloudDatabase(),
      user = '123456789012345678',
      env: CloudEnv = { SPINNER_DB: f.db, OWNER_DISCORD_ID: '223456789012345678' }
    try {
      f.sqlite
        .prepare(
          'INSERT INTO cloud_profiles(discord_id,display_name,payload,backup_payload) VALUES(?,?,?,?)',
        )
        .run(user, 'Provider', 'private-current', 'private-backup')
      const queries: string[] = [],
        prepare = f.db.prepare.bind(f.db)
      vi.spyOn(f.db, 'prepare').mockImplementation((sql) => {
        queries.push(sql)
        return prepare(sql)
      })
      const metadata = await readProfileMetadata(env, user)
      expect(metadata.has_payload).toBe(1)
      expect(metadata).not.toHaveProperty('payload')
      expect(metadata).not.toHaveProperty('backup_payload')
      expect(
        queries
          .filter((sql) => sql.startsWith('SELECT c.'))
          .every((sql) => !sql.includes('c.*') && !sql.includes('backup_payload')),
      ).toBe(true)
    } finally {
      f.close()
    }
  })
})
describe('persisted explicit cloud requests', () => {
  async function fixture() {
    const factory = new IDBFactory(),
      repository = new SaveRepository(factory)
    await repository.open()
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = factory.open('spinner-incremental-local', 1)
      r.onsuccess = () => resolve(r.result)
    })
    const write = (key: string, value: unknown) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction('saves', 'readwrite')
        tx.objectStore('saves').put(value, key)
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
      })
    return {
      factory,
      repository,
      db,
      write,
      close: () => {
        db.close()
        repository.close()
      },
    }
  }
  const attempt = () => ({
    kind: 'save' as const,
    input: { accountId: '123456789012345678', requestId: crypto.randomUUID(), expectedRevision: 0 },
    state: acceptSpin(freshState(), 0, () => 0.3),
  })
  it('survives remounts and retains the same original snapshot and ID despite further local progress', async () => {
    const f = await fixture()
    try {
      const original = attempt(),
        saved = await prepareCloudAttempt(f.factory, original)
      const next = attempt()
      next.state = settleSpin(original.state, 3000)
      expect(await prepareCloudAttempt(f.factory, next)).toEqual(saved)
      expect(await readCloudAttempt(f.factory)).toEqual(saved)
      await clearCloudAttempt(f.factory, crypto.randomUUID())
      expect(await readCloudAttempt(f.factory)).toEqual(saved)
      await clearCloudAttempt(f.factory, saved.input.requestId)
      expect(await readCloudAttempt(f.factory)).toBeNull()
    } finally {
      f.close()
    }
  })
  it('preserves unknown journals and requires an explicit status refresh for different actions/accounts', async () => {
    const f = await fixture()
    try {
      const original = attempt()
      await prepareCloudAttempt(f.factory, original)
      await expect(prepareCloudAttempt(f.factory, { ...original, kind: 'load' })).rejects.toThrow(
        /Refresh/,
      )
      await clearCloudAttempt(f.factory, undefined, true)
      const archive = await new Promise<unknown>((resolve) => {
        const r = f.db
          .transaction('saves')
          .objectStore('saves')
          .get('cloud-operation-original:' + original.input.requestId)
        r.onsuccess = () => resolve(r.result)
      })
      expect(archive).toMatchObject({ snapshot: encodeSave(original.state) })
      await f.write(CLOUD_ATTEMPT, { version: 999, raw: 'original' })
      await expect(prepareCloudAttempt(f.factory, attempt())).rejects.toThrow(/preserved/)
    } finally {
      f.close()
    }
  })
  it('deletes only exact readable duplicate archives and retains malformed/newer originals', async () => {
    const f = await fixture()
    try {
      const pair = { current: encodeSave(freshState()) }
      await f.write('pre-local-recovery:1', pair)
      await f.write('pre-local-recovery:2', pair)
      await f.write('pre-local-recovery:3', { current: { version: 999 } })
      await f.write('pre-local-recovery:4', { current: { version: 999 } })
      await new Promise<void>((resolve, reject) => {
        const tx = f.db.transaction('saves', 'readwrite')
        vi.stubGlobal('IDBKeyRange',IDBKeyRange)
        pruneRedundantArchives(tx.objectStore('saves'))
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
      })
      const keys = await new Promise<IDBValidKey[]>((resolve) => {
        const r = f.db.transaction('saves').objectStore('saves').getAllKeys()
        r.onsuccess = () => resolve(r.result)
      })
      expect(keys).toEqual(['pre-local-recovery:1', 'pre-local-recovery:3', 'pre-local-recovery:4'])
    } finally {
      f.close()
    }
  })
})
describe('native animation failures', () => {
  it('lands at the accepted result if creating or seeking an animation fails', () => {
    const setProperty = vi.fn(),
      cancel = vi.fn()
    const broken = { currentTime: 0, cancel }
    Object.defineProperty(broken, 'currentTime', {
      set() {
        throw Error('blocked seek')
      },
    })
    const element = { animate: () => broken, style: { setProperty } } as unknown as SVGGElement
    expect(seekWheelAnimation(element, 30, 1080, 3000, 1000)).toBeNull()
    expect(cancel).toHaveBeenCalledOnce()
    expect(setProperty).toHaveBeenCalledWith('transform', 'rotate(1110deg)')
  })
})

import { CURRENCIES, SPIN_CURRENCIES } from '../src/game/types'
import { LIFETIME_KEYS } from '../src/game/currencies'
import { CURRENCY_DISPLAY, orderedCurrencies } from '../src/presentation/currencies'
import { LEADERBOARD_CURRENCIES } from '../src/services/leaderboardTypes'
import { UPGRADE_IDS, V15_UPGRADE_IDS,V20_UPGRADE_IDS } from '../src/content/upgradeIds'
import { UPGRADES, freshUpgrades } from '../src/content/upgrades'
import { interpretation, supportedInterpretation } from '../src/game/interpretations'
import { collectionObserver } from '../src/ui/collectionObserver'
describe('registry completeness', () => {
  it('keeps main-world display, funding, ranking, and persisted currency projections complete including the unlocked Scrap spin resource', () => {
    expect(Object.keys(LIFETIME_KEYS).sort()).toEqual([...CURRENCIES].sort())
    expect(Object.keys(CURRENCY_DISPLAY).sort()).toEqual([...CURRENCIES].sort())
    expect([...LEADERBOARD_CURRENCIES].sort()).toEqual([...CURRENCIES].sort())
    expect(orderedCurrencies()).toEqual(['pies', 'rotations', 'scraps','muffins'])
    expect(SPIN_CURRENCIES).toContain('scraps')
    const state = freshState()
    for (const c of CURRENCIES) {
      state[c] = '1.25'
      state[LIFETIME_KEYS[c]] = '1.25'
    }
    const restored = decodeSave(encodeSave(state))
    for (const c of CURRENCIES) expect(restored[c]).toBe('1.25')
  })
  it('keeps upgrade definitions, fresh levels and the released source domain complete without silently extending history', () => {
    expect(UPGRADES.map((u) => u.id).sort()).toEqual([...UPGRADE_IDS].sort())
    expect(Object.keys(freshUpgrades()).sort()).toEqual([...UPGRADE_IDS].sort())
    expect(V15_UPGRADE_IDS).toHaveLength(16);expect(V20_UPGRADE_IDS).toHaveLength(23);expect(V20_UPGRADE_IDS.every(id=>UPGRADE_IDS.includes(id))).toBe(true);expect(V20_UPGRADE_IDS as readonly string[]).not.toContain(UPGRADE.autospinInterval)
  })
  it('dispatches every supported interpretation to an immutable policy and rejects unknown versions', () => {
    for (let version = 5; version <= 18; version++) {
      expect(supportedInterpretation(version)).toBe(true)
      expect(Object.isFrozen(interpretation(version))).toBe(true)
    }
    for (const version of [0, 4, 19, NaN, Infinity])
      expect(() => interpretation(version)).toThrow(/Unsupported/)
  })
})
describe('coalesced collection layout', () => {
  it('shares observers, coalesces resize/mutation bursts and cancels callbacks after cleanup', () => {
    let resize = () => {},
      mutate: (records:unknown[])=>void = () => {},
      frame = () => {}
    const cancel = vi.fn(),
      observe = vi.fn(),
      disconnect = vi.fn()
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((callback: () => void) => {
        frame = callback
        return 7
      }),
    )
    vi.stubGlobal('cancelAnimationFrame', cancel)
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resize = callback
        }
        observe = observe
        disconnect = disconnect
      },
    )
    vi.stubGlobal(
      'MutationObserver',
      class {
        constructor(callback: () => void) {
          mutate = callback
        }
        observe = observe
        disconnect = disconnect
      },
    )
    try {
      const observer = collectionObserver({
          querySelectorAll: () => [{}],
        } as unknown as HTMLElement),
        a = vi.fn(),
        b = vi.fn()
      observer.watch(a)
      observer.watch(b)
      resize()
      mutate([{type:'childList',target:{}}])
      resize()
      expect(requestAnimationFrame).toHaveBeenCalledOnce()
      frame()
      expect(a).toHaveBeenCalledTimes(1)
      expect(b).toHaveBeenCalledTimes(1)
      resize()
      observer.stop()
      frame()
      expect(a).toHaveBeenCalledTimes(1)
      expect(cancel).toHaveBeenCalledWith(7)
      expect(disconnect).toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
