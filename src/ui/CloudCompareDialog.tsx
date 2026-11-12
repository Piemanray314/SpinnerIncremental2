import { useEffect, useRef } from 'react'
import type { GameState } from '../game/types'
import type { CloudPreview } from '../services/cloudTypes'
import { NOTATIONS } from '../presentation/notations'
import { currencyName, formatCurrency, orderedCurrencies } from '../presentation/currencies'
export function CloudCompareDialog({kind,local,capturedAt,cloud,trigger,busy,confirm,cancel}:{kind:'save'|'load';local:GameState;capturedAt:number|null;cloud:CloudPreview;trigger:HTMLElement;busy:boolean;confirm():void;cancel():void}) {
  const dialog=useRef<HTMLDialogElement>(null),no=useRef<HTMLButtonElement>(null)
  useEffect(()=>{const element=dialog.current;element?.showModal();no.current?.focus();return()=>{element?.close();if(trigger.isConnected)trigger.focus()}},[trigger])
  return <dialog ref={dialog} className="rename-dialog cloud-compare-dialog" aria-labelledby="cloud-compare-title" onCancel={e=>{e.preventDefault();if(!busy)cancel()}} onClick={e=>e.stopPropagation()} onKeyDown={e=>e.stopPropagation()}>
    <h2 id="cloud-compare-title">Are you sure you want to overwrite your {kind==='save'?'cloud':'local'} save?</h2>
    <div className="cloud-compare-scroll"><table><thead><tr><th scope="col">Save</th><th scope="col">Current save</th><th scope="col">Cloud save</th></tr></thead><tbody>
      <tr><th scope="row">Timestamp</th><td>{capturedAt===null?'Original retry snapshot (time unavailable)':new Date(capturedAt).toLocaleString()}</td><td>{cloud.account.savedAt===null?'No cloud save':new Date(cloud.account.savedAt).toLocaleString()}</td></tr>
      {orderedCurrencies().map(currency=><tr key={currency}><th scope="row">{currencyName(currency,undefined,'title')}</th><td>{formatCurrency(local[currency],currency,{notation:NOTATIONS[local.numberFormat]})}</td><td>{cloud.currencies?formatCurrency(cloud.currencies[currency],currency,{notation:NOTATIONS[local.numberFormat]}):'—'}</td></tr>)}
    </tbody></table></div>
    <div className="rename-actions"><button ref={no} disabled={busy} onClick={cancel}>Cancel</button><button disabled={busy} onClick={confirm}>Confirm Cloud {kind==='save'?'Save':'Load'}</button></div>
  </dialog>
}

