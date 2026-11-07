// Keep filters outside the scroll area while reserving two complete, possibly wrapped rows.
export function reserveMobileRows(list: HTMLElement): () => void {
  const mobile = matchMedia('(max-width: 720px)')
  const measure = () => {
    if (!mobile.matches) { list.style.removeProperty('--minimum-two-rows'); return }
    const rows = [...list.querySelectorAll<HTMLElement>('.item-row')].slice(0, 2)
    const style = getComputedStyle(list)
    const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
    const heights = rows.map(row => {
      const style = getComputedStyle(row)
      return row.getBoundingClientRect().height + parseFloat(style.marginTop) + parseFloat(style.marginBottom)
    })
    if (heights.length === 1) heights.push(heights[0])
    const height = Math.ceil(Math.max(240, padding + heights.reduce((sum, value) => sum + value, 0))) + 'px'
    if (list.style.getPropertyValue('--minimum-two-rows') !== height) list.style.setProperty('--minimum-two-rows', height)
  }
  const size = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
  const refresh = () => {
    size?.disconnect()
    if (mobile.matches) {
      size?.observe(list)
      for (const row of [...list.querySelectorAll<HTMLElement>('.item-row')].slice(0, 2)) size?.observe(row)
    }
    measure()
  }
  const items = new MutationObserver(refresh)
  items.observe(list, { childList: true, subtree: true, characterData: true })
  mobile.addEventListener('change', refresh)
  refresh()
  return () => {
    size?.disconnect(); items.disconnect(); mobile.removeEventListener('change', refresh)
    list.style.removeProperty('--minimum-two-rows')
  }
}
