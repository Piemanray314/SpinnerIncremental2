import type {CollectionWatch} from './collectionObserver'
// Keep filters outside the scroll area while reserving two complete, possibly wrapped rows.
export function reserveMobileRows(list: HTMLElement,watch?:CollectionWatch): () => void {
  const mobile = matchMedia('(max-width: 720px)')
  let stopped=false
  const measure = () => {
    if(stopped)return
    if (!mobile.matches) { list.style.removeProperty('--minimum-two-rows'); return }
    const allRows = list.querySelectorAll<HTMLElement>(list.classList?.contains('item-grid')?'.item-row':'.item-row:nth-child(-n+2)')
    const rows = Array.from({length:Math.min(2,allRows.length)},(_,index)=>allRows[index])
    const style = getComputedStyle(list)
    const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
    const heights = rows.map(row => {
      const style = getComputedStyle(row)
      return row.getBoundingClientRect().height + parseFloat(style.marginTop) + parseFloat(style.marginBottom)
    })
    if (heights.length === 1) heights.push(heights[0])
    let extent=heights.reduce((sum,value)=>sum+value,0)
    if(list.classList?.contains('item-grid')&&allRows.length){
      const lines=new Map<number,{top:number;bottom:number}>()
      for(const row of allRows){const rect=row.getBoundingClientRect(),style=getComputedStyle(row),top=Math.round(rect.top);if(!lines.has(top)&&lines.size===2)break;const previous=lines.get(top);lines.set(top,{top:rect.top,bottom:Math.max(previous?.bottom??0,rect.bottom+parseFloat(style.marginBottom))})}
      const visible=[...lines.values()]
      if(visible.length)extent=Math.max(...visible.map(row=>row.bottom))-visible[0].top
      if(visible.length===1)extent=extent*2+(parseFloat(style.rowGap)||0)
    }
    const height = Math.ceil(Math.max(240, padding + extent)) + 'px'
    if (list.style.getPropertyValue('--minimum-two-rows') !== height) list.style.setProperty('--minimum-two-rows', height)
  }
  if(watch){const unwatch=watch(measure,{scroll:false});mobile.addEventListener('change',measure);return()=>{stopped=true;unwatch();mobile.removeEventListener('change',measure);list.style.removeProperty('--minimum-two-rows')}}
  const size = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
  const refresh = () => {
    size?.disconnect()
    if (mobile.matches) {
      size?.observe(list)
      const rows=list.querySelectorAll<HTMLElement>('.item-row')
      for(let index=0;index<Math.min(2,rows.length);index++)size?.observe(rows[index])
    }
    measure()
  }
  const items = new MutationObserver(refresh)
  items.observe(list, { childList: true, subtree: true, characterData: true })
  mobile.addEventListener('change', refresh)
  refresh()
  return () => {
    stopped=true
    size?.disconnect(); items.disconnect(); mobile.removeEventListener('change', refresh)
    list.style.removeProperty('--minimum-two-rows')
  }
}
