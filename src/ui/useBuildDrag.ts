import {useEffect,useLayoutEffect,useRef} from 'react'
import {installBuildDrag} from './buildDrag'
import type {BuildDragOptions} from './buildDrag'
export function useBuildDrag(enabled:boolean,options:BuildDragOptions){
 const root=useRef<HTMLElement>(null),latest=useRef(options)
 useLayoutEffect(()=>{latest.current=options})
 useEffect(()=>{if(enabled&&root.current)return installBuildDrag(root.current,()=>latest.current)},[enabled])
 return root
}
