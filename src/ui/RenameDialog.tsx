import { useEffect, useRef, useState } from 'react'
import { itemNameProblem, MAX_ITEM_NAME_LENGTH } from '../game/itemNames'
export function RenameDialog({name,kind,disabled,confirm,cancel}:{name:string;kind:'slot'|'wheel';disabled:boolean;confirm:(name:string)=>void;cancel:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null)
  const [value,setValue]=useState(name)
  const problem=itemNameProblem(value)
  useEffect(()=>{
    const element=dialog.current
    element?.showModal();input.current?.focus();input.current?.select()
    return ()=>element?.close()
  },[])
  return <dialog ref={dialog} className="rename-dialog" aria-labelledby="rename-title" onCancel={cancel} onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
    <form onSubmit={e=>{e.preventDefault();if(!disabled&&!problem){confirm(value.trim())}}}>
      <h2 id="rename-title">Rename {kind==='slot'?'Slot':'Wheel'}</h2>
      <label htmlFor="rename-input">Name</label>
      <input ref={input} id="rename-input" value={value} maxLength={MAX_ITEM_NAME_LENGTH} disabled={disabled} onChange={e=>setValue(e.target.value)} aria-describedby={problem?'rename-problem':undefined} />
      {problem&&<p id="rename-problem" role="status">{problem}</p>}
      <div className="rename-actions"><button type="button" onClick={cancel}>Cancel</button><button type="submit" disabled={disabled||!!problem}>Confirm</button></div>
    </form>
  </dialog>
}
