import {useEffect,useRef,useState} from 'react'
import type {Action,GameState} from '../game/types'
const dialogue=[
 ["Why have you sold all your slots.","I don't know"],
 ["You realize this makes your progress way slower, right?","Yeah..."],
 ["SO WHY DID YOU DO IT??","I'M SORRY"],
 ["You make no sense","I'm just gangster like that"],
 ["...","..."],
 ["Okay.",":)"],
 ["So...","Can I have some slots please"],
 ["...","..."],
 ["Okay, fine. But don't let this happen again.","Thanks !!"],
] as const
function RecoveryDialogue({disabled,close,claim}:{disabled:boolean;close:()=>void;claim:()=>void}){
 const [step,setStep]=useState(0),dialog=useRef<HTMLDialogElement>(null),closeButton=useRef<HTMLButtonElement>(null)
 useEffect(()=>{const element=dialog.current,previous=document.activeElement;element?.showModal();closeButton.current?.focus();return()=>{element?.close();if(previous instanceof HTMLElement&&previous.isConnected)previous.focus()}},[])
 return <dialog ref={dialog} className="rename-dialog slot-rescue-dialog" aria-labelledby="slot-rescue-title" onCancel={close} onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}><h2 id="slot-rescue-title">Sighh...</h2><p>{dialogue[step][0]}</p><div className="rename-actions"><button ref={closeButton} onClick={close}>Close</button><button disabled={disabled} onClick={()=>{if(step===dialogue.length-1)claim();else setStep(step+1)}}>{dialogue[step][1]}</button></div></dialog>
}
export function LowSlotRecovery({state,disabled,action}:{state:GameState;disabled:boolean;action:(action:Action)=>void}){
 const [open,setOpen]=useState(false),[now,setNow]=useState(Date.now)
 useEffect(()=>{const delay=state.slotRescueReadyAt-Date.now();if(state.slots.length>=3||delay<=0)return;const timer=window.setTimeout(()=>setNow(Date.now()),Math.min(delay,2147483647));return()=>clearTimeout(timer)},[state.slotRescueReadyAt,state.slots.length,now])
 if(state.slots.length>=3||now<state.slotRescueReadyAt)return null
 return <><button className="slot-rescue-button" disabled={disabled} onClick={()=>setOpen(true)}>You are low on slots, huh...</button>{open&&<RecoveryDialogue disabled={disabled} close={()=>setOpen(false)} claim={()=>action({type:'rescue-slots',now:Date.now()})}/>}</>
}
