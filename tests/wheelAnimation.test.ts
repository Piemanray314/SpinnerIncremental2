import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { startWheelAnimation } from '../src/ui/wheelAnimation'

describe('wheel animation problem detection', () => {
  let transform: string, visibility: { visibilityState: string }
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] })
    transform = 'matrix(1, 0, 0, 1, 0, 0)'
    visibility = { visibilityState: 'visible' }
    vi.stubGlobal('document', visibility)
    vi.stubGlobal('window', { setInterval, clearInterval })
    vi.stubGlobal('getComputedStyle', () => ({ transform }))
  })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })
  function fixture() {
    const animation = { currentTime: 0, playState: 'running', cancel: vi.fn() }
    const element = { animate: vi.fn(() => animation) } as unknown as SVGGElement
    const report = vi.fn()
    const stop = startWheelAnimation(element, 30, 1200, 3000, 400, report)
    return { animation, element, report, stop }
  }
  it('does not warn on normal movement and seeks the accepted elapsed time', () => {
    const { animation, report, stop } = fixture()
    expect(animation.currentTime).toBe(400)
    for (const value of ['matrix(.8, .6, -.6, .8, 0, 0)', 'matrix(0, 1, -1, 0, 0, 0)', 'matrix(-1, 0, 0, -1, 0, 0)']) {
      transform = value
      vi.advanceTimersByTime(200)
    }
    expect(report).not.toHaveBeenCalledWith(true)
    expect(report).toHaveBeenCalledWith(false)
    stop()
  })
  it('reports missing or blocked animation APIs instead of throwing into React', () => {
    for (const element of [{}, { animate: () => { throw Error('blocked') } }]) {
      const report = vi.fn()
      const stop = startWheelAnimation(element as unknown as SVGGElement, 0, 1080, 3000, 0, report)
      expect(report).toHaveBeenCalledWith(true)
      expect(stop).not.toThrow()
    }
  })
  it('detects stalled rendered movement and clears the problem when movement recovers', () => {
    const { report, stop } = fixture()
    vi.advanceTimersByTime(400)
    expect(report).not.toHaveBeenCalled()
    vi.advanceTimersByTime(200)
    expect(report).toHaveBeenLastCalledWith(true)
    transform = 'matrix(0, 1, -1, 0, 0, 0)'
    vi.advanceTimersByTime(200)
    expect(report).toHaveBeenLastCalledWith(false)
    stop()
  })
  it('ignores hidden-tab pauses and gives the foreground tab a fresh observation window', () => {
    const { report, stop } = fixture()
    visibility.visibilityState = 'hidden'
    vi.advanceTimersByTime(2000)
    visibility.visibilityState = 'visible'
    vi.advanceTimersByTime(400)
    expect(report).not.toHaveBeenCalled()
    transform = 'matrix(0, 1, -1, 0, 0, 0)'
    vi.advanceTimersByTime(200)
    expect(report).toHaveBeenLastCalledWith(false)
    stop()
  })
  it('does not mistake a normally completed animation for a stall', () => {
    const { animation, report, stop } = fixture()
    animation.playState = 'finished'
    vi.advanceTimersByTime(1000)
    expect(report).not.toHaveBeenCalled()
    stop()
  })
  it('cancels observation and animation on unmount or replaced spin', () => {
    const { animation, report, stop } = fixture()
    stop()
    vi.advanceTimersByTime(1000)
    expect(report).not.toHaveBeenCalled()
    expect(animation.cancel).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  })
})
