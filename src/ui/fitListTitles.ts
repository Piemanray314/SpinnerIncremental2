import {collectionObserver} from './collectionObserver'
import type {CollectionWatch} from './collectionObserver'

interface Fit { text:string; width:number; height:number; maximum:number; font:string }
interface Search { title:HTMLElement; style:CSSStyleDeclaration; probe:HTMLElement; fit:Fit; low:number; high:number; size:number; best:number }
const property='--title-fit-size'

// Titles have their own fixed grid area. Batch each search round across all
// changed titles: never alternate a style write and a layout read per row.
export function fitListTitles(list:HTMLElement,watch?:CollectionWatch):()=>void {
  let stopped=false,cache=new WeakMap<HTMLElement,Fit>(),titlesVersion=-1,titlesCache:HTMLElement[]=[],surface:HTMLDivElement|null=null
  const probes:HTMLElement[]=[]
  const write=(title:HTMLElement,size:number)=>{
    const value=size+'px'
    if(title.style.getPropertyValue(property)!==value)title.style.setProperty(property,value)
  }
  const overflows=(title:HTMLElement)=>title.scrollHeight>title.clientHeight+1||title.scrollWidth>title.clientWidth+1
  const measure=()=>{
    if(stopped||list.classList.contains('item-grid'))return
    const searches:Search[]=[]
    // Rows are uniform and fixed-height. Fit only the visible window plus one
    // buffer row on each side; scrolling fits newly exposed titles on demand.
    const version=subscription.version?.()
    if(version===undefined||version!==titlesVersion){titlesCache=[...list.querySelectorAll<HTMLElement>('.item-summary strong')];titlesVersion=version??-1}
    const titles=titlesCache
    let visible=titles
    const row=titles[0]?.closest?.<HTMLElement>('.item-row')
    if(row&&list.clientHeight>0){
      const style=getComputedStyle(row),stride=parseFloat(style.height)+(parseFloat(style.marginBottom)||0)
      if(stride>0){
        const padding=parseFloat(getComputedStyle(list).paddingTop)||0
        const start=Math.max(0,Math.floor((list.scrollTop-padding)/stride)-1)
        const end=Math.min(titles.length,Math.ceil((list.scrollTop+list.clientHeight-padding)/stride)+1)
        visible=titles.slice(start,end)
      }
    }
    // All geometry/style reads precede the first font-size write.
    for(const title of visible){
      const width=title.clientWidth,height=title.clientHeight
      if(width<=0||height<=0)continue
      const style=getComputedStyle(title),maximum=Math.max(9,Math.floor(parseFloat(style.getPropertyValue('--title-max-font-size'))))
      if(!Number.isFinite(maximum))continue
      const fit={text:title.textContent??'',width,height,maximum,font:[style.fontFamily,style.fontWeight,style.fontStyle,style.fontVariant,style.fontStretch,style.letterSpacing,Number.isFinite(parseFloat(style.lineHeight)/parseFloat(style.fontSize))?parseFloat(style.lineHeight)/parseFloat(style.fontSize):style.lineHeight,style.whiteSpace,style.overflowWrap,style.wordBreak,style.textTransform,style.direction].join('|')}
      const previous=cache.get(title)
      if(previous&&fit.text===previous.text&&fit.width===previous.width&&fit.height===previous.height&&fit.maximum===previous.maximum&&fit.font===previous.font)continue
      searches.push({title,style,probe:title,fit,low:9,high:maximum-1,size:maximum,best:9})
    }
    if(!searches.length)return
    // Fit in an isolated, invisible surface. Changing a probe font cannot
    // repeatedly relayout the inventory; real titles receive one final write.
    if(!surface&&typeof document!=='undefined'){surface=document.createElement('div');surface.setAttribute('aria-hidden','true');Object.assign(surface.style,{position:'fixed',left:'0',top:'0',width:'0',height:'0',contain:'strict',visibility:'hidden',overflow:'hidden',pointerEvents:'none'});document.body.append(surface)}
    if(surface){
      surface.setAttribute('aria-hidden','true')
      Object.assign(surface.style,{position:'fixed',left:'0',top:'0',width:'0',height:'0',contain:'strict',visibility:'hidden',overflow:'hidden',pointerEvents:'none'})
      for(const [index,search] of searches.entries()){
        const {style,fit}=search,probe=probes[index]??document.createElement('strong')
        if(!probes[index]){probes[index]=probe;surface.append(probe)}
        const lineHeight=parseFloat(style.lineHeight)/parseFloat(style.fontSize)
        Object.assign(probe.style,{position:'absolute',display:'block',boxSizing:'content-box',width:fit.width+'px',height:fit.height+'px',padding:'0',border:'0',margin:'0',overflow:'hidden',
          font:style.font,fontSize:'var(--title-fit-size)',lineHeight:Number.isFinite(lineHeight)?String(lineHeight):'normal',letterSpacing:style.letterSpacing,whiteSpace:style.whiteSpace,overflowWrap:style.overflowWrap,wordBreak:style.wordBreak,textTransform:style.textTransform,direction:style.direction})
        probe.textContent=fit.text;search.probe=probe
      }
    }
    try{
    for(const search of searches)write(search.probe,search.size)
    let pending=searches.filter(search=>{
      if(overflows(search.probe))return search.low<=search.high
      search.best=search.size
      return false
    })
    // At most five binary-search rounds for the existing 9..25px title range.
    while(pending.length){
      for(const search of pending){search.size=Math.floor((search.low+search.high)/2);write(search.probe,search.size)}
      pending=pending.filter(search=>{
        if(overflows(search.probe))search.high=search.size-1
        else {search.best=search.size;search.low=search.size+1}
        return search.low<=search.high
      })
    }
    for(const search of searches){write(search.title,search.best);cache.set(search.title,search.fit)}
    }finally{for(const probe of probes)probe.textContent=''}
  }
  const observer=watch?null:collectionObserver(list)
  const subscription=watch??observer!.watch
  const unwatch=subscription(measure)
  const fonts=typeof document==='undefined'?undefined:document.fonts
  const fontChange=()=>{cache=new WeakMap();if(subscription.schedule)subscription.schedule();else measure()}
  fonts?.addEventListener('loadingdone',fontChange)
  return ()=>{
    stopped=true;surface?.remove();unwatch();observer?.stop();fonts?.removeEventListener('loadingdone',fontChange)
    for(const title of list.querySelectorAll<HTMLElement>('.item-summary strong'))title.style.removeProperty(property)
  }
}
