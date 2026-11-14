import {planBuildDrop} from './buildDrop'
import type {BuildDragItem,BuildDropTarget} from './buildDrop'
import type {Action,GameState} from '../game/types'

export interface BuildDragOptions {state:GameState;disabled:boolean;action:(action:Action)=>boolean|void;dropped:(item:BuildDragItem,target:BuildDropTarget)=>void}
// One delegated gesture, one floating thumbnail. Pointer movement never enters
// React state, collection projection, title fitting or the game/save pipeline.
function sameDropInputs(a:GameState,b:GameState|undefined){
 return !!b&&a.slots===b.slots&&a.wheels===b.wheels&&a.inventory===b.inventory&&a.loadout===b.loadout&&a.upgrades===b.upgrades&&a.pending===b.pending&&a.prestige.animation===b.prestige.animation&&a.prestige.feeds===b.prestige.feeds&&a.confirmScrapping===b.confirmScrapping
}
export function installBuildDrag(root:HTMLElement,read:()=>BuildDragOptions){
 const doc=root.ownerDocument,win=doc.defaultView!
 let gesture:{item:BuildDragItem;row:Element;pointer:number;startX:number;startY:number;x:number;y:number;ghost:HTMLElement|null;target:Element|null;wheel:Element|null;sector:Element|null;checkedState?:GameState;checkedDisabled?:boolean}|null=null
 let frame:number|undefined,suppressClick=false,clickTimer:number|undefined
 const notices=new Map<HTMLElement,number>()
 const announce=doc.createElement('span');announce.className='build-drag-announcement';announce.setAttribute('role','status');announce.setAttribute('aria-live','polite');root.append(announce)
 const clear=()=>{
  root.removeAttribute('data-build-drag-kind')
  if(frame!==undefined)win.cancelAnimationFrame(frame);frame=undefined
  if(gesture){gesture.row.removeAttribute('data-build-dragging');gesture.target?.removeAttribute('data-build-hover');gesture.wheel?.removeAttribute('data-build-hover');gesture.sector?.closest('svg')?.querySelector('[data-build-hover-overlay]')?.removeAttribute('href');gesture.ghost?.remove();if(root.hasPointerCapture?.(gesture.pointer))root.releasePointerCapture(gesture.pointer)}
  gesture=null
 }
 const notice=(message:string,x:number,y:number)=>{
  announce.textContent=message
  const el=doc.createElement('span');el.className='build-drop-notice'+(read().state.reducedMotion?' build-drop-reduced':'');el.textContent=message
  // Keep short feedback visible when the release point is near a screen edge.
  el.style.left=Math.max(8,Math.min(x,win.innerWidth-190))+'px';el.style.top=Math.max(32,y)+'px'
  doc.body.append(el);const timer=win.setTimeout(()=>{el.remove();notices.delete(el)},1400);notices.set(el,timer)
 }
 const hit=(x:number,y:number):{element:Element;target:BuildDropTarget|null;wheel:Element|null;sector:Element|null}|null=>{
  const node=doc.elementFromPoint(x,y);if(!node||!root.contains(node))return null
  const area=node.closest('[data-build-workbench]'),wheel=area?.querySelector('[data-build-wheel]')??null
  const scrap=node.closest('[data-build-scrap]')
  if(scrap)return {element:scrap,target:{kind:'scrap'},wheel,sector:null}
  const inventory=node.closest('.inventory-browser')
  if(inventory)return {element:inventory,target:{kind:'inventory'},wheel:null,sector:null}
  if(!area||!wheel)return null
  const sector=gesture?.item.kind==='wheel'?null:node.closest('[data-build-position]'),onWheel=!!node.closest('[data-build-wheel]'),empty=wheel.getAttribute('data-build-empty-position')
  return {element:sector??(onWheel?wheel:area),target:onWheel?empty!==null?{kind:'empty',position:Number(empty)}:{wheelId:wheel.getAttribute('data-build-wheel')!,position:sector?Number(sector.getAttribute('data-build-position')):null}:null,wheel,sector}
 }
 const scrollAt=(x:number,y:number)=>{
  const edge=48,delta=y<edge?-12:y>win.innerHeight-edge?12:0
  if(delta){
   // Mobile Build stacks its wheel below the inventory. Continue scrolling
   // while held at the viewport edge so a single gesture can reach the wheel.
   const page=doc.scrollingElement,main=root.closest('main')
   const scroller=main&&main.scrollHeight>main.clientHeight&&win.getComputedStyle(main).overflowY!=='visible'?main:page
   if(scroller){const before=scroller.scrollTop;scroller.scrollTop+=delta;if(before!==scroller.scrollTop)return true}
  }
  const list=doc.elementFromPoint(x,y)?.closest<HTMLElement>('.item-list')
  if(list&&root.contains(list)){
   const rect=list.getBoundingClientRect(),step=y<rect.top+24?-10:y>rect.bottom-24?10:0,before=list.scrollTop
   if(step)list.scrollTop+=step
   return list.scrollTop!==before
  }
  return false
 }
 const paint=()=>{
  frame=undefined;const current=gesture;if(!current?.ghost)return
  current.ghost.style.transform=`translate3d(${current.x+12}px,${current.y+12}px,0)`
  const found=hit(current.x,current.y),element=found?.element??null
  const options=read(),changed=element!==current.target||!sameDropInputs(options.state,current.checkedState)||options.disabled!==current.checkedDisabled
  if(element!==current.target){current.target?.removeAttribute('data-build-hover');current.target=element}
  if(found?.wheel!==current.wheel){current.wheel?.removeAttribute('data-build-hover');current.wheel=found?.wheel??null}
  if(found?.sector!==current.sector){current.sector?.closest('svg')?.querySelector('[data-build-hover-overlay]')?.removeAttribute('href');current.sector=found?.sector??null}
  if(found&&changed){
   const plan=found.target?planBuildDrop(options.state,current.item,found.target,options.disabled):null,status=plan&&!plan.problem?'valid':'invalid'
   found.element.setAttribute('data-build-hover',status)
   found.wheel?.setAttribute('data-build-hover',found.target&&('wheelId' in found.target||found.target.kind==='empty')?status:'invalid')
   current.checkedState=options.state;current.checkedDisabled=options.disabled
  }
  if(found?.sector?.id){const overlay=found.sector.closest('svg')?.querySelector('[data-build-hover-overlay]'),href='#'+found.sector.id;if(overlay?.getAttribute('href')!==href)overlay?.setAttribute('href',href)}
  if(scrollAt(current.x,current.y))frame=win.requestAnimationFrame(paint)
 }
 const down=(e:PointerEvent)=>{
  if(e.button!==0||!e.isPrimary||gesture||read().disabled)return
  const target=e.target instanceof Element?e.target:null,row=target?.closest('.item-list [data-item-id], [data-build-slot]')
  if(!row||!root.contains(row))return
  const state=read().state,mountedId=row.getAttribute('data-build-slot')
  let item:BuildDragItem
  if(mountedId){
   const wheelId=row.closest('[data-build-wheel]')?.getAttribute('data-build-wheel'),position=Number(row.getAttribute('data-build-position'))
   if(!wheelId||!state.wheels.some(w=>w.id===wheelId&&w.slots[position]===mountedId))return
   item={kind:'slot',id:mountedId,from:{wheelId,position}}
  }else{
   if(e.pointerType==='touch'&&!target?.closest('.item-thumbnail'))return
   const kind=row.getAttribute('data-item-kind'),id=row.getAttribute('data-item-id')!
   if(kind==='slot'){if(!state.inventory.includes(id))return;item={kind,id}}
   else{if(kind!=='wheel'||!state.wheels.some(w=>w.id===id)||[state.loadout.mainWheelId,...state.loadout.supportWheelIds].includes(id))return;item={kind,id}}
  }
  gesture={item,row,pointer:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,ghost:null,target:null,wheel:null,sector:null}
 }
 const move=(e:PointerEvent)=>{
  const current=gesture;if(!current||current.pointer!==e.pointerId)return
  current.x=e.clientX;current.y=e.clientY
  if(!current.ghost){
   if(Math.hypot(e.clientX-current.startX,e.clientY-current.startY)<6)return
   const thumbnail=current.row.querySelector('.item-thumbnail')??root.querySelector('[data-build-thumbnail="'+current.item.id+'"] .item-thumbnail');if(!thumbnail){clear();return}
   const ghost=doc.createElement('div');ghost.className='build-drag-ghost';ghost.setAttribute('aria-hidden','true');ghost.append(thumbnail.cloneNode(true))
   const style=win.getComputedStyle(root);for(const name of ['--panel','--surface','--stroke','--ink'])ghost.style.setProperty(name,style.getPropertyValue(name))
   doc.body.append(ghost);current.ghost=ghost;current.row.setAttribute('data-build-dragging','true');root.setAttribute('data-build-drag-kind',current.item.kind);root.setPointerCapture?.(e.pointerId)
  }
  e.preventDefault();if(frame===undefined)frame=win.requestAnimationFrame(paint)
 }
 const up=(e:PointerEvent)=>{
  const current=gesture;if(!current||current.pointer!==e.pointerId)return
  if(!current.ghost){clear();return}
  e.preventDefault();suppressClick=true;clickTimer=win.setTimeout(()=>{suppressClick=false;clickTimer=undefined},0)
  const found=hit(e.clientX,e.clientY),item=current.item;clear()
  if(!found?.target)return
  const options=read(),plan=planBuildDrop(options.state,item,found.target,options.disabled)
  if(plan.problem){notice(plan.problem,e.clientX,e.clientY);return}
  if(plan.action){const applied=options.action(plan.action);if(applied!==false)options.dropped(item,found.target)}
 }
 const cancel=()=>clear()
 const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&gesture){e.preventDefault();clear()}}
 const click=(e:MouseEvent)=>{if(suppressClick){e.preventDefault();e.stopPropagation()}}
 root.addEventListener('pointerdown',down);root.addEventListener('click',click,true)
 win.addEventListener('pointermove',move,{passive:false});win.addEventListener('pointerup',up);win.addEventListener('pointercancel',cancel);win.addEventListener('blur',cancel);win.addEventListener('keydown',key)
 return ()=>{clear();if(clickTimer!==undefined)win.clearTimeout(clickTimer);for(const [el,timer]of notices){win.clearTimeout(timer);el.remove()}notices.clear();announce.remove();root.removeEventListener('pointerdown',down);root.removeEventListener('click',click,true);win.removeEventListener('pointermove',move);win.removeEventListener('pointerup',up);win.removeEventListener('pointercancel',cancel);win.removeEventListener('blur',cancel);win.removeEventListener('keydown',key)}
}
