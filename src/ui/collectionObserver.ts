export type CollectionWatch=((measure:()=>void,options?:{scroll?:boolean})=>()=>void)&{version?:()=>number;schedule?:()=>void}
export function collectionObserver(list:HTMLElement):{watch:CollectionWatch;stop():void}{
 const callbacks=new Map<()=>void,boolean>()
 let stopped=false,frame:number|undefined,layout=false,version=0
 const measure=()=>{frame=undefined;const all=layout;layout=false;if(!stopped)for(const [callback,scroll] of callbacks)if(all||scroll)callback()}
 const schedule=(all:boolean)=>{layout ||= all;if(stopped||frame!==undefined)return;if(typeof requestAnimationFrame==='undefined')measure();else frame=requestAnimationFrame(measure)}
 const resize=()=>schedule(true),scroll=()=>schedule(false)
 const sizes=typeof ResizeObserver==='undefined'?null:new ResizeObserver(resize)
 sizes?.observe(list);list.addEventListener?.('scroll',scroll,{passive:true})
 const mutations=new MutationObserver(records=>{
  let changed=false,structure=false
  for(const record of records){
   if(record.type==='attributes'){if(record.target===list)changed=true;continue}
   const target=record.type==='characterData'?record.target.parentElement:record.target as HTMLElement
   if(target===list||target?.closest?.('.item-summary strong')||target?.closest?.('.item-summary')){changed=true;if(record.type==='childList')structure=true}
  }
  if(structure)version++
  if(changed)schedule(true)
 })
 mutations.observe(list,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class']})
 const watch:CollectionWatch=Object.assign((callback:()=>void,options?:{scroll?:boolean})=>{callbacks.set(callback,options?.scroll!==false);schedule(true);return()=>{callbacks.delete(callback)}},{version:()=>version,schedule:resize})
 return {watch,stop:()=>{stopped=true;if(frame!==undefined)cancelAnimationFrame(frame);sizes?.disconnect();list.removeEventListener?.('scroll',scroll);mutations.disconnect();callbacks.clear()}}
}
