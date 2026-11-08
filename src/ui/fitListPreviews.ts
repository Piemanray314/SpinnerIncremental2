import type {CollectionWatch} from './collectionObserver'
// Rows determine their own height; previews are out of flow to avoid a height feedback loop.
// Bound unusually tall/name-heavy previews so text always retains usable horizontal space.
export function fitListPreviews(list:HTMLElement,watch?:CollectionWatch):()=>void {
  let rows:HTMLElement[]=[],stopped=false
  const measure=()=>{
    if(stopped)return
    const grid=list.classList.contains('item-grid')
    for(const row of rows){
      if(grid){row.style.removeProperty('--row-preview-size');continue}
      for(const selector of ['.item-summary strong','.item-value b']){
        const text=row.querySelector<HTMLElement>(selector)
        if(!text)continue
        text.style.removeProperty('font-size')
        const size=parseFloat(getComputedStyle(text).fontSize)
        const container=text.parentElement!
        const overflows=()=>container.scrollHeight>container.clientHeight+1||container.scrollWidth>container.clientWidth+1
        if(size>9&&overflows()){
          let low=1,high=Math.ceil(size-9)
          while(low<high){const mid=Math.floor((low+high)/2);text.style.fontSize=(size-mid)+'px';if(overflows())low=mid+1;else high=mid}
          text.style.fontSize=(size-low)+'px'
        }
      }
      const s=getComputedStyle(row)
      const inner=(axis:'height'|'width')=>parseFloat(s[axis])-(axis==='height'?parseFloat(s.paddingTop)+parseFloat(s.paddingBottom)+parseFloat(s.borderTopWidth)+parseFloat(s.borderBottomWidth):parseFloat(s.paddingLeft)+parseFloat(s.paddingRight)+parseFloat(s.borderLeftWidth)+parseFloat(s.borderRightWidth))
      const height=inner('height'),width=inner('width')
      if(!Number.isFinite(height)||!Number.isFinite(width)||height<=0||width<=0)continue
      const px=Math.floor(Math.min(height,width*.34))+'px'
      if(row.style.getPropertyValue('--row-preview-size')!==px)row.style.setProperty('--row-preview-size',px)
    }
  }
  if(watch){const unwatch=watch(()=>{const next=[...list.querySelectorAll<HTMLElement>('.item-row')];for(const row of rows)if(!next.includes(row))row.style.removeProperty('--row-preview-size');rows=next;measure()});return()=>{stopped=true;unwatch();for(const row of rows)row.style.removeProperty('--row-preview-size')}}
  const sizes=typeof ResizeObserver==='undefined'?null:new ResizeObserver(measure)
  const refresh=()=>{
    if(stopped)return
    sizes?.disconnect()
    const next=[...list.querySelectorAll<HTMLElement>('.item-row')]
    for(const row of rows)if(!next.includes(row))row.style.removeProperty('--row-preview-size')
    rows=next;sizes?.observe(list);for(const row of rows)sizes?.observe(row)
    measure()
  }
  const items=new MutationObserver(refresh)
  items.observe(list,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class']})
  refresh()
  return ()=>{stopped=true;sizes?.disconnect();items.disconnect();for(const row of rows)row.style.removeProperty('--row-preview-size')}
}
