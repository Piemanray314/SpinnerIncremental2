import {useCallback,useSyncExternalStore} from 'react'
// Boolean snapshots stay stable between the deadline and relevant input changes.
// Readiness is resampled on mount/input change, even if no timer was needed before.
export function useDeadline(deadline:number,enabled=true){
 const snapshot=useCallback(()=>enabled&&Date.now()>=deadline,[deadline,enabled])
 const subscribe=useCallback((changed:()=>void)=>{
  if(!enabled)return()=>{}
  let timer:ReturnType<typeof setTimeout>|undefined
  const check=()=>{changed();const delay=deadline-Date.now();if(delay>0)timer=setTimeout(check,Math.min(delay,2147483647))}
  check()
  return()=>clearTimeout(timer)
 },[deadline,enabled])
 return useSyncExternalStore(subscribe,snapshot,snapshot)
}
