import {freshState} from '../src/game/engine'
import { UPGRADE } from '../src/content/upgradeIds'
import { describe, expect, it } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import { SaveRepository } from '../src/persistence/repository'
import { GameController } from '../src/runtime/controller'
import type { GameState } from '../src/game/types'

describe('runtime clock, durable actions and idempotency', () => {
  function setup(repository = new SaveRepository(new IDBFactory(), 'runtime')) {
    let mono = 0, wall = 100000, calls = 0
    const clock = { mono: () => mono, wall: () => wall }
    const game = new GameController(repository, clock, () => { calls++; return 0.3 })
    return { game, repository, clock, randomCalls: () => calls,
      advance: (ms: number) => { mono += ms; wall += ms }, shiftWall: (ms: number) => { wall += ms } }
  }
  it('survives Strict Mode-like duplicate starts and spam clicks', async () => {
    const { game, advance, randomCalls } = setup()
    await Promise.all([game.activate(), game.activate()])
    expect(game.getSnapshot().mode).toBe('active')
    await Promise.all(Array.from({ length: 30 }, () => game.spin()))
    expect(game.getSnapshot().state?.accepted).toBe(1)
    expect(randomCalls()).toBe(2)
    advance(3000)
    await Promise.all([game.tick(), game.tick(), game.tick()])
    expect(game.getSnapshot().state?.pies).toBe('3')
    expect(game.getSnapshot().state?.settled).toBe(1)
  })
  it('ignores wall-clock jumps in an active session and settles after resume', async () => {
    const { game, advance, shiftWall } = setup()
    await game.activate(); await game.spin()
    shiftWall(86400000)
    await game.tick()
    expect(game.getSnapshot().state?.settled).toBe(0)
    advance(60000); await game.tick()
    expect(game.getSnapshot().state?.settled).toBe(1)
    expect(game.getSnapshot().state?.diagnostics).toEqual([])
  })
  it('exposes current animation time for remounts and expires temporary result text', async () => {
    const { game, advance } = setup()
    await game.activate(); await game.spin(); advance(1200)
    expect(game.getSpinElapsed()).toBe(1200)
    advance(1800); await game.tick()
    expect(game.getSnapshot().showResult).toBe(true)
    advance(4000); await game.tick()
    expect(game.getSnapshot().showResult).toBe(false)
    expect(game.getSnapshot().state?.last?.pies.value).toBe('3')
    await game.activate()
    expect(game.getSnapshot().showResult).toBe(false)
  })
  it('refresh does not reroll or re-earn a completed spin', async () => {
    const original = setup()
    await original.game.activate(); await original.game.spin()
    original.advance(1000)
    const reloaded = new GameController(original.repository, original.clock, () => { throw new Error('Must not reroll') })
    await reloaded.activate(); await reloaded.tick()
    expect(reloaded.getSnapshot().state?.settled).toBe(0)
    original.advance(2000); await reloaded.tick()
    expect(reloaded.getSnapshot().state?.pies).toBe('3')
    const third = new GameController(original.repository, original.clock, () => 0)
    await third.activate(); original.advance(999999); await third.tick()
    expect(third.getSnapshot().state?.pies).toBe('3')
    expect(third.getSnapshot().state?.accepted).toBe(1)
  })
  it('waits a full remaining duration on reload after a backward wall-clock jump', async () => {
    const original = setup()
    await original.game.activate(); await original.game.spin(); original.shiftWall(-50000)
    const reloaded = new GameController(original.repository, original.clock, () => 0)
    await reloaded.activate(); original.advance(2999); await reloaded.tick()
    expect(reloaded.getSnapshot().state?.settled).toBe(0)
    original.advance(1); await reloaded.tick()
    expect(reloaded.getSnapshot().state?.settled).toBe(1)
    expect(reloaded.getSnapshot().state?.diagnostics).toEqual([])
  })
  it('keeps the existing automatic deadline after a rejected purchase',async()=>{
    const f=setup(),s=freshState();s.automatic=true;s.upgrades[UPGRADE.infiniteEnergyGlitch]=1;s.guide={step:17,welcomeDismissed:true}
    await f.repository.save(s,null);await f.game.activate();f.advance(9000)
    await f.game.action({type:'buy-global',upgradeId:UPGRADE.tastyPies,mode:1})
    expect(f.game.getSnapshot().feedback?.kind).toBe('rule')
    f.advance(1000);await f.game.tick()
    expect(f.game.getSnapshot().state?.accepted).toBe(1)
    await f.game.release();f.repository.close()
  })
  it('standby tabs cannot start spins or spend balances', async () => {
    const { game, randomCalls } = setup()
    await game.activate(); await game.release(); await game.spin()
    await game.action({ type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 1 })
    expect(game.getSnapshot().mode).toBe('standby')
    expect(game.getSnapshot().state?.revision).toBe(0)
    expect(randomCalls()).toBe(0)
  })
  it('does not activate after losing tab control while loading', async () => {
    let resume!: () => void
    const held = new Promise<void>(resolve => { resume = resolve })
    class DelayedLoad extends SaveRepository {
      override async load() { await held; return super.load() }
    }
    const { game } = setup(new DelayedLoad(new IDBFactory(), 'delayed-load'))
    const loading = game.activate()
    const releasing = game.release()
    resume()
    await Promise.all([loading, releasing])
    expect(game.getSnapshot().mode).toBe('standby')
    expect(game.getSnapshot()).toMatchObject({state:null,busy:false,saved:false})
  })
  it('does not animate an accepted spin or grant rewards if acceptance cannot save', async () => {
    class FailingSave extends SaveRepository {
      fail = false
      override async save(next: GameState, expected: number | null) {
        if (this.fail) throw new Error('Storage quota')
        return super.save(next, expected)
      }
    }
    const repository = new FailingSave(new IDBFactory(), 'failure')
    const { game } = setup(repository)
    await game.activate(); repository.fail = true; await game.spin()
    expect(game.getSnapshot().mode).toBe('error')
    expect(game.getSnapshot().saved).toBe(false)
    expect(game.getSnapshot().state?.pending).toBe(null)
    expect(game.getSnapshot().state?.pies).toBe('0')
    expect(game.getSnapshot().diagnostics[0].checkId).toBe('STORAGE_OPERATION')
  })
  it('failed payout persistence leaves the durable pending spin recoverable', async () => {
    class FailingSave extends SaveRepository {
      fail = false
      override async save(next: GameState, expected: number | null) {
        if (this.fail) throw new Error('Storage quota')
        return super.save(next, expected)
      }
    }
    const repository = new FailingSave(new IDBFactory(), 'failed-payout')
    const { game, advance, clock } = setup(repository)
    await game.activate(); await game.spin(); repository.fail = true; advance(5000); await game.tick()
    expect(game.getSnapshot().mode).toBe('error')
    expect(game.getSnapshot().state?.pies).toBe('0')
    repository.fail = false
    const restored = new GameController(repository, clock, () => { throw new Error('No reroll') })
    await restored.activate(); await restored.tick()
    expect(restored.getSnapshot().state?.pies).toBe('3')
    expect(restored.getSnapshot().state?.settled).toBe(1)
  })
})
