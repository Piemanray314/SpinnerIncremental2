import {useEffect,useRef} from 'react'
export function FeedConfirm({yes,no,disabled}:{yes:()=>void;no:()=>void;disabled:boolean}){
 const cancel=useRef<HTMLButtonElement>(null),confirm=useRef<HTMLButtonElement>(null)
 useEffect(()=>{const before=document.activeElement as HTMLElement|null;cancel.current?.focus();return()=>before?.focus()},[])
 return <div className="welcome-backdrop" onClick={e=>e.stopPropagation()} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'&&!disabled)no();if(e.key==='Tab'){e.preventDefault();(document.activeElement===cancel.current?confirm:cancel).current?.focus()}}}><section className="welcome-dialog feed-confirm" role="dialog" aria-modal="true" aria-label="Confirm Feed"><h2>Are you sure you want to feed?</h2><div className="feed-confirm-buttons"><button ref={cancel} disabled={disabled} onClick={no}>No</button><button ref={confirm} disabled={disabled} onClick={yes}>Yes</button></div></section></div>
}
