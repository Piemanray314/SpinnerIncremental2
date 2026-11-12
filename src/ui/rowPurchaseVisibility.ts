type Watching={observer:IntersectionObserver;callbacks:Map<Element,(visible:boolean)=>void>}
const lists=new WeakMap<Element,Watching>()
// One observer per list. Offscreen rows keep fixed geometry without computing
// exact bulk quotes; entering the viewport primes only the row and a buffer.
export function watchRowPurchases(element:Element,update:(visible:boolean)=>void){
 const root=element.closest('.item-list')
 if(!root||typeof IntersectionObserver==='undefined'){update(true);return()=>{}}
 let watching=lists.get(root)
 if(!watching){const callbacks=new Map<Element,(visible:boolean)=>void>(),observer=new IntersectionObserver(entries=>{for(const entry of entries)callbacks.get(entry.target)?.(entry.isIntersecting)},{root,rootMargin:'128px'});watching={observer,callbacks};lists.set(root,watching)}
 watching.callbacks.set(element,update);watching.observer.observe(element)
 return()=>{watching.callbacks.delete(element);watching.observer.unobserve(element);if(!watching.callbacks.size){watching.observer.disconnect();lists.delete(root)}}
}
