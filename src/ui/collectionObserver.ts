// One observer pair per collection. Fixed row geometry means selection, badges
// and value changes cannot invalidate title fitting or the mobile row reserve.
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
  sizes?.observe(list)
  list.addEventListener?.('scroll',schedule,{passive:true})
  const mutations = new MutationObserver(records=>{
    if(records.some(record=>{
      if(record.type==='attributes')return record.target===list
      const target=record.type==='characterData'?record.target.parentElement:record.target as HTMLElement
      return target===list||!!target?.closest?.('.item-summary strong')
    }))schedule()
  })
  mutations.observe(list, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['class'],
  })
  return {
    watch: (callback) => {
      callbacks.add(callback)
      schedule()
      return () => {
        callbacks.delete(callback)
      }
    },
    stop: () => {
      stopped = true
      if (frame !== undefined) cancelAnimationFrame(frame)
      sizes?.disconnect()
      list.removeEventListener?.('scroll',schedule)
      mutations.disconnect()
      callbacks.clear()
    },
  }
}
