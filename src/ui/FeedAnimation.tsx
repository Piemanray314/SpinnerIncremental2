import {feedFrame} from '../presentation/feedAnimation'
import {FEED_ANIMATION_MS} from '../content/muffins'
import {useCallback,useEffect,useState,useRef} from 'react'
import {createPortal} from 'react-dom'
import monster from '../../assets/Muffin Man.png'
import mouth from '../../assets/Muffin Man Mouth.png'
import pleased from '../../assets/Muffin Man Pleased.png'
export function FeedAnimation({startedAt,elapsed,reduced=false}:{startedAt:number;elapsed?:()=>number;reduced?:boolean}){
 const overlay=useRef<HTMLDivElement>(null)
 const [resume]=useState(()=>({anchor:performance.now(),elapsed:Math.min(FEED_ANIMATION_MS,Math.max(0,Date.now()-startedAt))}))
 const sample=useCallback(()=>elapsed?elapsed():Math.min(FEED_ANIMATION_MS,resume.elapsed+Math.max(0,performance.now()-resume.anchor)),[elapsed,resume])
 const [frame,setFrame]=useState(()=>feedFrame(sample(),innerWidth,innerHeight))
 const previous=useRef(frame)
 useEffect(()=>{
  const before=document.activeElement as HTMLElement|null;overlay.current?.focus();let animation=0
  const draw=()=>{
   const next=feedFrame(sample(),innerWidth,innerHeight),old=previous.current
   if(next.size!==old.size||next.scale!==old.scale||next.offsetY!==old.offsetY||next.blackOpacity!==old.blackOpacity||next.visible!==old.visible||next.image!==old.image||next.imageOpacity!==old.imageOpacity){previous.current=next;setFrame(next)}
   animation=requestAnimationFrame(draw)
  }
  animation=requestAnimationFrame(draw)
  return()=>{cancelAnimationFrame(animation);before?.focus()}
 },[sample])
 return createPortal(<div ref={overlay} className="feed-animation" role="status" aria-label="Feeding the Muffin Monster" tabIndex={-1} onClick={e=>e.stopPropagation()} onKeyDown={e=>{e.preventDefault();e.stopPropagation()}}><div className="feed-black" style={{opacity:frame.blackOpacity}} />{frame.visible&&<img alt="" src={frame.image==='pleased'?pleased:frame.image==='mouth'?mouth:monster} style={{width:frame.size,height:frame.size,transform:'translate(-50%,-50%) translateY('+(reduced?0:frame.offsetY)+'px) scale('+(reduced?1:frame.scale)+')',opacity:frame.imageOpacity}} />}<img className="feed-preload" alt="" src={mouth} /><img className="feed-preload" alt="" src={pleased} /></div>,document.body)
}
