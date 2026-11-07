import {useEffect,useRef} from 'react'
import {WELCOME_TEXT} from '../content/guide'
export function Welcome({close,disabled}:{close:()=>void;disabled:boolean}){
 const button=useRef<HTMLButtonElement>(null)
 useEffect(()=>{button.current?.focus()},[])
 return <div className="welcome-backdrop" onClick={e=>e.stopPropagation()} onKeyDown={e=>{e.stopPropagation();if(e.key==='Tab'){e.preventDefault();button.current?.focus()}if(e.key==='Escape'&&!disabled)close()}}><section className="welcome-dialog" role="dialog" aria-modal="true" aria-label="Welcome"><button ref={button} className="welcome-close" aria-label="Close Welcome" disabled={disabled} onClick={close}>×</button><p>{WELCOME_TEXT}</p></section></div>
}
