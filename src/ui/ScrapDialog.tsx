import { useEffect, useRef } from 'react'
import type { ScrapWarning } from '../game/scrapping'
export function ScrapDialog({warning,problem,disabled,confirm,cancel,names}:{names?:readonly string[];warning:ScrapWarning;problem:string|null;disabled:boolean;confirm:()=>void;cancel:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null),no=useRef<HTMLButtonElement>(null)
  useEffect(()=>{const element=dialog.current,trigger=document.activeElement;element?.showModal();no.current?.focus();return ()=>{element?.close();if(trigger instanceof HTMLElement&&trigger.isConnected)trigger.focus()}},[])
  return <dialog ref={dialog} className="rename-dialog" aria-labelledby="scrap-title" onCancel={cancel} onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
    <h2 id="scrap-title">Are you sure you want to scrap</h2>{names?<ul>{names.map((name,i)=><li key={i}>{name}</li>)}</ul>:<p>{warning.message}</p>}{problem&&<p role="status">{problem}</p>}
    <div className="rename-actions"><button ref={no} onClick={cancel}>No</button><button disabled={disabled||!!problem} onClick={confirm}>Yes</button></div>
  </dialog>
}
