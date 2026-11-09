import {useCallback,useLayoutEffect,useRef} from 'react'

// Keep row handlers stable while using the latest committed parent callback.
export function useItemSelect(onSelect:(id:string)=>void){
  const latest=useRef(onSelect)
  useLayoutEffect(()=>{latest.current=onSelect},[onSelect])
  return useCallback((id:string)=>latest.current(id),[])
}
