import {createContext,memo,useContext,useEffect,useLayoutEffect,useMemo,useRef,useCallback,useState} from 'react'
import type {ReactNode} from 'react'
import type {Action,GameState,SlotInstance,WheelInstance} from '../game/types'
import {canPrestigeSlot} from '../game/costs'
import {slotDefinition} from '../game/entities'
import {formatCosts} from '../presentation/costs'
import {readInventoryQuotes} from './inventoryQuotes'
import {useFormatting} from './useFormatting'
import {watchRowPurchases} from './rowPurchaseVisibility'
type Wallet=Pick<GameState,'pies'|'rotations'|'scraps'|'muffins'>
const PurchaseContext=createContext<{wallet:Wallet;disabled:boolean;action:(action:Action)=>void}|null>(null)
export function RowPurchases({state,disabled,action,children}:{state:GameState;disabled:boolean;action:(action:Action)=>void;children:ReactNode}){
 const latest=useRef(action);useLayoutEffect(()=>{latest.current=action},[action])
 const send=useCallback((a:Action)=>latest.current(a),[]),{pies,rotations,scraps,muffins}=state
 const value=useMemo(()=>({wallet:{pies,rotations,scraps,muffins},disabled,action:send}),[pies,rotations,scraps,muffins,disabled,send])
 return <PurchaseContext.Provider value={value}>{children}</PurchaseContext.Provider>
}
export const RowPurchaseButtons=memo(function RowPurchaseButtons({item,kind}:{item:SlotInstance|WheelInstance;kind:'slot'|'wheel'}){
 const context=useContext(PurchaseContext),element=useRef<HTMLDivElement>(null),[visible,setVisible]=useState(false),{formatNumber,options}=useFormatting()
 useEffect(()=>element.current?watchRowPurchases(element.current,setVisible):undefined,[])
 const {pies,rotations,scraps,muffins}=context?.wallet??{},enabled=context!==null
 const quote=useMemo(()=>enabled&&visible?readInventoryQuotes({pies:pies??'0',rotations:rotations??'0',scraps:scraps??'0',muffins:muffins??'0'},item,kind):null,[enabled,pies,rotations,scraps,muffins,visible,item,kind])
 const slot=kind==='slot'?item as SlotInstance:null,prestige=!!slot&&canPrestigeSlot(slot),unsupported=!!slot&&slotDefinition(slot).levelRule==='none'
 if(!context)return null
 return <div className="row-purchases" ref={element} onClick={event=>event.stopPropagation()}>{(['one','max']as const).map(mode=>{
  const q=quote?.[mode],label=q?.capped&&!q.count?'Maxed':mode==='one'?(prestige?'Prestige':'Buy 1'):q?.count?'Buy '+formatNumber(q.count):'Buy Max',cost='Cost: '+(q?formatCosts(q.costs,options):'…')
  return <button key={mode} aria-label={(mode==='one'?'Upgrade once: ':'Upgrade max: ')+item.name} disabled={context.disabled||unsupported||!q?.count||!!q?.unavailable} title={q?.problem?.detail??cost} onClick={()=>context.action(kind==='wheel'?{type:'upgrade-wheel',wheelId:item.id,mode:mode==='one'?1:'max'}:mode==='one'&&prestige?{type:'prestige-slot',slotId:item.id}:{type:'upgrade-slot',slotId:item.id,mode:mode==='one'?1:'max'})}><span>{label}</span><small>{cost}</small></button>
 })}</div>
})
