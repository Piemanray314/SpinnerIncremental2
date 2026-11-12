import {collectionObserver} from './collectionObserver'
import { fitListTitles } from './fitListTitles'
import { reserveMobileRows } from './reserveMobileRows'
import { useEffect, useLayoutEffect, useRef } from 'react'

// Reveal the selected row after navigation; filter/session state is owned separately.
export function useItemReveal(id?: string,request=0,layoutKey?:boolean) {
  const list = useRef<HTMLDivElement>(null)
  const position=useRef(0),lastReveal=useRef<{request:number}|null>(null),preservePosition=layoutKey!==undefined
  // Purchase controls change row height and DOM shape. Save a fraction of the
  // scrollable extent before selection replaces those rows; no row scan needed.
  useLayoutEffect(()=>{
    const element=list.current
    if(!element||!preservePosition)return
    const remember=()=>{position.current=element.scrollTop/Math.max(1,element.scrollHeight-element.clientHeight)}
    element.addEventListener('scroll',remember,{passive:true})
    element.addEventListener('pointerdown',remember,{capture:true,passive:true})
    remember()
    return ()=>{element.removeEventListener('scroll',remember);element.removeEventListener('pointerdown',remember,true)}
  },[preservePosition])
  useLayoutEffect(()=>{
    const element=list.current
    if(element&&layoutKey!==undefined)element.scrollTop=position.current*Math.max(0,element.scrollHeight-element.clientHeight)
  },[layoutKey])
  useEffect(() => {
    if (!list.current) return
    const observer=collectionObserver(list.current)
    const stopTitles=fitListTitles(list.current,observer.watch),stopMobile=reserveMobileRows(list.current,observer.watch)
    return ()=>{observer.stop();stopTitles();stopMobile()}
  }, [])
  useEffect(() => {
    const previous=lastReveal.current
    lastReveal.current={request}
    if (id&&(!preservePosition||!previous||previous.request!==request)) list.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [id,request,preservePosition])
  return list
}
