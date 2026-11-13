import {useEffect,useRef} from 'react'
export function ScrapFilteredDialog({disabled,problem,cancel,confirm,names,kind='slot'}:{kind?:'slot'|'wheel';names?:readonly string[];disabled:boolean;problem:string|null;cancel:()=>void;confirm:()=>void}) {
 const dialog=useRef<HTMLDialogElement>(null),no=useRef<HTMLButtonElement>(null)
 useEffect(()=>{const element=dialog.current;element?.showModal();no.current?.focus();return()=>element?.close()},[])
 return <dialog ref={dialog} className="rename-dialog scrap-filtered-dialog" aria-labelledby="scrap-filtered-title" aria-describedby="scrap-filtered-description" onCancel={cancel} onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
  <h2 id="scrap-filtered-title">Are you sure you want to scrap</h2>
  <p id="scrap-filtered-description">The following {kind==='wheel'?'wheels':'slots'} will be scrapped:</p><ul>{names?.map((name,i)=><li key={i}>{name}</li>)}</ul>
  {problem&&<p role="status">{problem}</p>}
  <div className="rename-actions"><button disabled={disabled||!!problem} onClick={confirm}>Yes</button><button ref={no} onClick={cancel}>No</button></div>
 </dialog>
}
