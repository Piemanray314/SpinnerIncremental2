// The wheel animates independently. React only needs stage/countdown boundaries.
export function boundaryTimer(update:()=>number|null):()=>void{
 let timer:ReturnType<typeof setTimeout>|undefined,stopped=false
 const tick=()=>{clearTimeout(timer);if(stopped)return;const delay=update();if(delay!==null)timer=setTimeout(tick,Math.max(1,delay))}
 document.addEventListener('visibilitychange',tick)
 // Defer the initial update out of the effect's synchronous setup.
 timer=setTimeout(tick,0)
 return()=>{stopped=true;clearTimeout(timer);document.removeEventListener('visibilitychange',tick)}
}
