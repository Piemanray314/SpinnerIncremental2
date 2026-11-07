import { afterEach, describe, expect, it, vi } from 'vitest'
import { reserveMobileRows } from '../src/ui/reserveMobileRows'

afterEach(() => vi.unstubAllGlobals())
function fixture(mobile = true) {
  const properties = new Map<string, string>()
  let rows = [{ height: 180, marginTop: '0px', marginBottom: '8px' }, { height: 210, marginTop: '0px', marginBottom: '8px' }]
  const rowElements = () => rows.map(row => ({ ...row, getBoundingClientRect: () => ({ height: row.height }) }))
  const list = {
    style: { getPropertyValue: (key: string) => properties.get(key), setProperty: (key: string, value: string) => properties.set(key, value), removeProperty: (key: string) => properties.delete(key) },
    querySelectorAll: () => rowElements(), paddingTop: '8px', paddingBottom: '8px',
  }
  let resize = () => {}, mutate = () => {}, mediaChange = () => {}
  const media = { matches: mobile, addEventListener: vi.fn((_event, callback) => { mediaChange = callback }), removeEventListener: vi.fn() }
  const disconnectSize = vi.fn(), disconnectItems = vi.fn(), observe = vi.fn()
  vi.stubGlobal('matchMedia', () => media)
  vi.stubGlobal('getComputedStyle', (element: unknown) => element)
  vi.stubGlobal('ResizeObserver', class { constructor(callback: () => void) { resize = callback } observe = observe; disconnect = disconnectSize })
  vi.stubGlobal('MutationObserver', class { constructor(callback: () => void) { mutate = callback } observe = vi.fn(); disconnect = disconnectItems })
  const stop = reserveMobileRows(list as unknown as HTMLElement)
  return { height: () => properties.get('--minimum-two-rows'), reflow: (height: number) => { rows[0].height = height; resize() },
    replace: (heights: number[]) => { rows = heights.map(height => ({ height, marginTop: '0px', marginBottom: '8px' })); mutate() },
    desktop: () => { media.matches = false; mediaChange() }, stop, disconnectSize, disconnectItems, media }
}
describe('mobile collection space', () => {
  it('reserves two complete rows including padding and spacing, and follows wrapping changes', () => {
    const f = fixture()
    expect(f.height()).toBe('422px')
    f.reflow(260)
    expect(f.height()).toBe('502px')
    f.stop()
  })
  it('remeasures filtered or replaced rows and retains a useful minimum for a short or empty list', () => {
    const f = fixture()
    f.replace([160])
    expect(f.height()).toBe('352px')
    f.replace([])
    expect(f.height()).toBe('240px')
    f.replace([80, 90, 900])
    expect(f.height()).toBe('240px')
    f.stop()
  })
  it('leaves desktop sizing alone and removes observers, listeners and mobile sizing on cleanup', () => {
    const desktop = fixture(false)
    expect(desktop.height()).toBeUndefined()
    desktop.stop()
    const f = fixture()
    f.desktop()
    expect(f.height()).toBeUndefined()
    f.stop()
    expect(f.disconnectSize).toHaveBeenCalled()
    expect(f.disconnectItems).toHaveBeenCalledOnce()
    expect(f.media.removeEventListener).toHaveBeenCalledWith('change', expect.any(Function))
  })
})
