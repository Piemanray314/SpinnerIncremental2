// One observer pair per collection, shared by preview fitting and mobile space.
// Resize/mutation bursts coalesce into a frame; cleanup cancels queued work.
export type CollectionWatch = (measure: () => void) => () => void
export function collectionObserver(list: HTMLElement): {
  watch: CollectionWatch
  stop(): void
} {
  const callbacks = new Set<() => void>()
  let stopped = false,
    frame: number | undefined
  const measure = () => {
    frame = undefined
    if (!stopped) for (const callback of callbacks) callback()
  }
  const schedule = () => {
    if (stopped || frame !== undefined) return
    if (typeof requestAnimationFrame === 'undefined') measure()
    else frame = requestAnimationFrame(measure)
  }
  const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule)
  const refresh = () => {
    if (stopped) return
    sizes?.disconnect()
    sizes?.observe(list)
    for (const row of list.querySelectorAll<HTMLElement>('.item-row')) sizes?.observe(row)
    schedule()
  }
  const mutations = new MutationObserver(refresh)
  mutations.observe(list, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['class'],
  })
  refresh()
  return {
    watch: (callback) => {
      callbacks.add(callback)
      callback()
      return () => {
        callbacks.delete(callback)
      }
    },
    stop: () => {
      stopped = true
      if (frame !== undefined) cancelAnimationFrame(frame)
      sizes?.disconnect()
      mutations.disconnect()
      callbacks.clear()
    },
  }
}
