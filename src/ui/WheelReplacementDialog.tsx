import {useEffect,useRef} from 'react'
export function WheelReplacementDialog({problem,disabled,confirm,cancel}:{problem:string|null;disabled:boolean;confirm:()=>void;cancel:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),no=useRef<HTMLButtonElement>(null)
 useEffect(()=>{const element=dialog.current,trigger=document.activeElement;element?.showModal();no.current?.focus();return()=>{element?.close();if(trigger instanceof HTMLElement&&trigger.isConnected)trigger.focus()}},[])
 return <dialog ref={dialog} className="rename-dialog" aria-labelledby="wheel-replacement-title" onCancel={cancel} onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
  <h2 id="wheel-replacement-title">This will unequip all current slots</h2>{problem&&<p role="status">{problem}</p>}
  <div className="rename-actions"><button ref={no} onClick={cancel}>Cancel</button><button disabled={disabled||!!problem} onClick={confirm}>Continue</button></div>
 </dialog>
}
