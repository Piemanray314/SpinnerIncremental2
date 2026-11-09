import {feedFrame} from '../presentation/feedAnimation'
import {useEffect,useState,useRef} from 'react'
import {createPortal} from 'react-dom'
import monster from '../../assets/Muffin Man.png'
import mouth from '../../assets/Muffin Man Mouth.png'
import pleased from '../../assets/Muffin Man Pleased.png'
export function FeedAnimation({startedAt}:{startedAt:number}){
 const overlay=useRef<HTMLDivElement>(null)
 const [now,setNow]=useState(()=>Date.now())
 useEffect(()=>{const before=document.activeElement as HTMLElement|null;overlay.current?.focus();let frame=0;const draw=()=>{setNow(Date.now());frame=requestAnimationFrame(draw)};frame=requestAnimationFrame(draw);return()=>{cancelAnimationFrame(frame);before?.focus()}},[])
 const frame=feedFrame(now-startedAt,innerWidth,innerHeight)
 return createPortal(<div ref={overlay} className="feed-animation" role="status" aria-label="Feeding the Muffin Monster" tabIndex={-1} onClick={e=>e.stopPropagation()} onKeyDown={e=>{e.preventDefault();e.stopPropagation()}}><div className="feed-black" style={{opacity:frame.blackOpacity}} />{frame.visible&&<img alt="" src={frame.image==='pleased'?pleased:frame.image==='mouth'?mouth:monster} style={{width:frame.size,height:frame.size,transform:'translate(-50%,-50%) translateY('+frame.offsetY+'px) scale('+frame.scale+')',opacity:frame.imageOpacity}} />}<img className="feed-preload" alt="" src={mouth} /><img className="feed-preload" alt="" src={pleased} /></div>,document.body)
}
