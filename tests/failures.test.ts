import { UPGRADE } from '../src/content/upgradeIds'
import { describe, expect, it, vi } from 'vitest'
import { IDBFactory } from 'fake-indexeddb'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { CalculationError, ConfigurationError, RuleRejection } from '../src/game/errors'
import { acceptSpin, freshState } from '../src/game/engine'
import type { Action } from '../src/game/types'
import { SaveRepository } from '../src/persistence/repository'
import { RevisionConflict, SaveProblem } from '../src/persistence/errors'
import { GameController } from '../src/runtime/controller'
import { classifyFailure } from '../src/runtime/failures'
import type { FailureContext } from '../src/runtime/failures'
import { ActionFeedback } from '../src/ui/ActionFeedback'

describe('failure classification and player feedback', () => {
  it.each([
    [new RuleRejection('Select an available slot.'), 'action', 'rule', 'ACTION_REJECTED'],
    [new RuleRejection('Unknown owned slot.'), 'calculation', 'internal', 'INTERNAL_CALCULATION'],
    [new DOMException('Quota detail', 'QuotaExceededError'), 'storage', 'storage', 'STORAGE_OPERATION'],
    [new RevisionConflict('Expected 3, found 4'), 'storage', 'conflict', 'REVISION_CONFLICT'],
    [new ConfigurationError('PRICE_MISSING', 'Tasty Pies level 4 missing'), 'storage', 'internal', 'PRICE_MISSING'],
    [new CalculationError('RANDOM_SAMPLE', 'NaN sample'), 'calculation', 'internal', 'RANDOM_SAMPLE'],
    [new SaveProblem('REWARD_TRACE', 'Invalid trace'), 'storage', 'internal', 'REWARD_TRACE'],
    [new Error('Unexpected calculation detail'), 'calculation', 'internal', 'INTERNAL_CALCULATION'],
  ] as const)('classifies %s in %s without exposing technical details', (error, context, kind, checkId) => {
    const result = classifyFailure(error, context as FailureContext)
    expect(result).toMatchObject({ kind, checkId })
    expect(result.detail).toContain(error.message)
    if (kind !== 'rule') expect(result.message).not.toContain(error.message)
    expect(result.message).not.toMatch(/cheat|flag/i)
    if (kind === 'internal' || kind === 'conflict') expect(result.message).not.toMatch(/storage/i)
  })
  it('keeps a rule rejection visible without pausing or changing saved state', async () => {
    const repo = new SaveRepository(new IDBFactory())
    const game = new GameController(repo, { mono: () => 0, wall: () => 1000 }, () => 0.3)
    await game.activate()
    const before = structuredClone(game.getSnapshot().state)
    await game.action({ type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 1 })
    const view = game.getSnapshot()
    expect(view.mode).toBe('active'); expect(view.saved).toBe(true)
    expect(view.state).toEqual(before)
    expect(view.feedback).toEqual({ kind: 'rule', message: 'You cannot afford this purchase.' })
    const html = renderToStaticMarkup(createElement(ActionFeedback, { feedback: view.feedback, dismiss() {} }))
    expect(html).toContain('role="status"'); expect(html).toContain('cannot afford'); expect(html).toContain('Dismiss')
    game.dismissFeedback(); expect(game.getSnapshot().feedback).toBe(null)
    repo.close()
  })
  it('pauses internal action failures and retains technical details only in runtime diagnostics', async () => {
    const repo = new SaveRepository(new IDBFactory())
    const game = new GameController(repo, { mono: () => 0, wall: () => 1000 }, () => 0.3)
    await game.activate()
    await game.action({ type: 'not-an-action' } as unknown as Action)
    expect(game.getSnapshot()).toMatchObject({ mode: 'error', feedback: { kind: 'internal' } })
    expect(game.getSnapshot().message).not.toContain('not-an-action')
    expect(game.getSnapshot().diagnostics[0].checkId).toBe('UNSUPPORTED_HANDLER')
    expect(game.getSnapshot().state?.revision).toBe(0)
    repo.close()
  })
  it('validates configuration before any save load/write and reports a startup failure', async () => {
    const repo = new SaveRepository(new IDBFactory())
    const load = vi.spyOn(repo, 'load')
    const check = vi.fn(() => { throw new ConfigurationError('PRICE_COVERAGE', 'Missing price fixture') })
    const game = new GameController(repo, { mono: () => 0, wall: () => 1000 }, () => 0.3, check)
    await game.activate()
    expect(load).not.toHaveBeenCalled()
    expect(game.getSnapshot()).toMatchObject({ mode: 'error', feedback: { kind: 'internal' }, diagnostics: [{ checkId: 'PRICE_COVERAGE' }] })
    repo.close()
  })
  it('validates a successful catalog only once, never during ticks or purchases', async () => {
    const repo = new SaveRepository(new IDBFactory())
    const check = vi.fn()
    const game = new GameController(repo, { mono: () => 0, wall: () => 1000 }, () => 0.3, check)
    await game.activate(); await game.activate(); await game.action({ type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 1 }); await game.spin(); await game.tick()
    expect(check).toHaveBeenCalledTimes(1)
    expect(game.getSnapshot().feedback).toBe(null)
    repo.close()
  })
  it('distinguishes a stale save revision from a storage error without overwriting the winner', async () => {
    const repo = new SaveRepository(new IDBFactory())
    const game = new GameController(repo, { mono: () => 0, wall: () => 1000 }, () => 0.3)
    await game.activate()
    const winner = acceptSpin(freshState(), 1000, () => 0.2)
    await repo.save(winner, 0)
    await game.spin()
    expect(game.getSnapshot()).toMatchObject({ mode: 'error', feedback: { kind: 'conflict' } })
    const loaded = await repo.load()
    expect(loaded.kind === 'ready' && loaded.state).toEqual(winner)
    repo.close()
  })
  it('does not label a failed random calculation as storage failure or consume a spin', async () => {
    const repo = new SaveRepository(new IDBFactory())
    const game = new GameController(repo, { mono: () => 0, wall: () => 1000 }, () => NaN)
    await game.activate(); await game.spin()
    expect(game.getSnapshot()).toMatchObject({ mode: 'error', feedback: { kind: 'internal' }, state: { accepted: 0, pending: null } })
    expect(game.getSnapshot().message).not.toMatch(/storage|random|NaN/i)
    expect(game.getSnapshot().diagnostics[0].checkId).toBe('RANDOM_SAMPLE')
    repo.close()
  })
  it('bounds technical diagnostics without adding failed transitions to the save', async () => {
    const repo = new SaveRepository(new IDBFactory())
    const game = new GameController(repo, { mono: () => 0, wall: () => 1000 }, () => 0.3)
    await game.activate()
    for (let i = 0; i < 25; i++) await game.action({ type: 'buy-global', upgradeId: UPGRADE.tastyPies, mode: 1 })
    expect(game.getSnapshot().diagnostics).toHaveLength(20)
    expect(game.getSnapshot().state?.diagnostics).toEqual([])
    expect(game.getSnapshot().state?.revision).toBe(0)
    repo.close()
  })
})
