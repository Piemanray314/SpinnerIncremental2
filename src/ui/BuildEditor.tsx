import {useMemo,useState} from 'react'
import {useBuildDrag} from './useBuildDrag'
import {ItemThumbnail} from './ItemThumbnail'
import {equippedScrapProblem,scrapConfirmation,scrapUnlocked} from '../game/scrapping'
import {ScrapDialog} from './ScrapDialog'
import type {ScrapWarning} from '../game/scrapping'
import {WheelReplacementDialog} from './WheelReplacementDialog'
import {reconcileBuildMemory} from './buildMemory'
import type {BuildMemory} from './uiSession'
import {useOwnershipIndex} from './ownershipContext'
import {SlotValueProvider} from './SlotValueProvider'
import {secondSupportId} from '../game/guide'
import {GuideBadge} from './GuideBadge'
import {spinEditProblem} from '../game/actionRules'
import {ClearNotifications} from './ClearNotifications'
import {useFormatting} from './useFormatting'
import {buildFocus} from './itemSelection'
import type {ItemSelection} from './itemSelection'
import {useUiState} from './uiSession'
import {replacementProblem,slotColor,slotDefinition,wheelCapacity,wheelDefinition,wheelSwapProblem} from '../game/entities'
import {WheelProduction} from './WheelProduction'
import {supportCapacity} from '../game/progression'
import type {Action,GameState} from '../game/types'
import {SlotList} from './SlotList'
import {WheelList} from './WheelList'
import {WheelView} from './WheelView'
import {ItemTabs} from './ItemTabs'
import {planBuildDrop} from './buildDrop'

type WheelSwap=Extract<Action,{type:'swap-wheel'}>
export function BuildEditor({state,disabled,action,openItem,selection=null,focusRequest=0,notificationsDisabled=false}:{state:GameState;disabled:boolean;action:(a:Action)=>void;openItem:(kind:'slot'|'wheel',id:string)=>void;selection?:ItemSelection;notificationsDisabled?:boolean;focusRequest?:number}){
 const {formatNumber}=useFormatting(),index=useOwnershipIndex(state),capacity=supportCapacity(state.upgrades)
 const [scrapping,setScrapping]=useState<{wheelId:string;position:number;id:string;warning:ScrapWarning}|null>(null)
 const [replacing,setReplacing]=useState<{action:WheelSwap;slots:(string|null)[]}|null>(null)
 const [valueMode,setValueMode]=useUiState('itemValues',previous=>previous??'effective')
 const [stored,setStored]=useUiState('build',previous=>{
  if(previous&&(!selection||previous.request===focusRequest))return previous
  const initial=buildFocus(state,selection),source=initial.kind==='wheel'?'list-wheel':initial.position===null?'list-slot':'wheel-position'
  return {...initial,request:focusRequest,lastSelected:source,lastSlotSource:source==='list-wheel'?'list-slot':source}
 })
 const remembered=reconcileBuildMemory(state,stored,index)
 const setRemembered=(update:(previous:BuildMemory)=>BuildMemory)=>setStored(previous=>update(reconcileBuildMemory(state,previous,index)))
 const {kind,position,inventoryId,ownedWheelId,lastSelected}=remembered
 const positions=useMemo(()=>Array.from({length:capacity+1},(_,i)=>i===0?state.loadout.mainWheelId:state.loadout.supportWheelIds[i-1]??null),[capacity,state.loadout])
 const requested=remembered.buildPosition??positions.indexOf(remembered.wheelId)
 const physicalPosition=Math.max(0,Math.min(capacity,requested))
 const wheel=index.wheels.get((kind==='wheel'?positions[physicalPosition]:positions[physicalPosition]??state.loadout.mainWheelId)??'')??null
 const frame=wheel?wheelDefinition(wheel):null,slotId=wheel&&position!==null?wheel.slots[position]??null:null
 const selectedWheel=index.wheels.get(ownedWheelId??''),supportIndex=wheel?state.loadout.supportWheelIds.indexOf(wheel.id):-1
 const setPosition=(position:number|null)=>setRemembered(previous=>({...previous,position}))
 const setWheelId=(wheelId:string)=>setRemembered(previous=>({...previous,wheelId,buildPosition:physicalPosition}))
 const setKind=(kind:'slot'|'wheel')=>setRemembered(previous=>({...previous,kind,lastSelected:kind==='slot'?previous.lastSlotSource:'list-wheel'}))
 const choosePosition=(position:number)=>setRemembered(previous=>({...previous,position,lastSelected:'wheel-position',lastSlotSource:'wheel-position'}))
 const chooseItem=(kind:'slot'|'wheel',id:string)=>{setRemembered(previous=>({...previous,...(kind==='slot'?{inventoryId:id,lastSelected:'list-slot' as const,lastSlotSource:'list-slot' as const}:{ownedWheelId:id,lastSelected:'list-wheel' as const})}));const group=kind==='slot'?'buildSlots':'buildWheels';if(state.notifications[group].includes(id))action({type:'seen-item',group,id})}
 const cycle=(direction:number)=>{
  setRemembered(previous=>{const wheelTab=previous.kind==='wheel',choices=wheelTab?positions:index.activeIds,current=wheelTab?Math.max(0,Math.min(capacity,previous.buildPosition??positions.indexOf(previous.wheelId))):Math.max(0,choices.indexOf(previous.wheelId)),next=(current+direction+choices.length)%choices.length,id=choices[next];return {...previous,wheelId:id??'',buildPosition:wheelTab?next:positions.indexOf(id),position:null}})
 }
 const wheelAction:Action|null=selectedWheel?(wheel?{type:'swap-wheel',activeWheelId:wheel.id,selectedWheelId:selectedWheel.id}:{type:'add-wheel',wheelId:selectedWheel.id,position:physicalPosition-1}):null
 const problem=kind==='wheel'?selectedWheel?(wheel?wheelSwapProblem(state,wheel.id,selectedWheel.id):planBuildDrop(state,{kind:'wheel',id:selectedWheel.id},{kind:'empty',position:physicalPosition}).problem):'Select an owned wheel.':!wheel?'Equip a wheel before adding slots.':position===null?'Select a position on the wheel.':!inventoryId?'Select an available slot.':replacementProblem(state,wheel,position,inventoryId)
 const requestAction=(a:Action):boolean=>{
  if(a.type==='swap-wheel'&&state.confirmWheelReplacement&&!index.active.has(a.selectedWheelId)){
   const current=index.wheels.get(a.activeWheelId)
   if(current?.slots.some(Boolean)){setReplacing({action:a,slots:[...current.slots]});return false}
  }
  action(a);return true
 }
 const replacingWheel=replacing?index.wheels.get(replacing.action.activeWheelId):null
 const replacementChanged=!!replacing&&(!replacingWheel||replacing.slots.length!==replacingWheel.slots.length||replacing.slots.some((id,i)=>id!==replacingWheel.slots[i]))
 const replaceProblem=replacing?(replacementChanged?'The mounted slots changed. Review the wheel again.':wheelSwapProblem(state,replacing.action.activeWheelId,replacing.action.selectedWheelId)??spinEditProblem(state,replacing.action)):null
 const openId=kind==='wheel'?(lastSelected==='list-wheel'?selectedWheel?.id??null:wheel?.id??null):lastSelected==='list-slot'?(index.slots.has(inventoryId??'')?inventoryId:null):slotId
 const openName=kind==='wheel'?index.wheels.get(openId??'')?.name:index.slots.get(openId??'')?.name
 const activeEdit=!!state.pending,scrapReason=slotId&&wheel?equippedScrapProblem(state,wheel.id,position!,slotId):'Select an equipped slot.'
 const confirmProblem=scrapping?equippedScrapProblem(state,scrapping.wheelId,scrapping.position,scrapping.id):null
 const changedScrap=!!scrapping&&!confirmProblem&&scrapConfirmation(state,'slot',scrapping.id).count!==scrapping.warning.count
 const requestEquippedScrap=(wheelId:string,position:number,id:string)=>{if(disabled||equippedScrapProblem(state,wheelId,position,id))return;const warning=scrapConfirmation(state,'slot',id);if(state.confirmScrapping)setScrapping({wheelId,position,id,warning});else action({type:'scrap-equipped',wheelId,position,slotId:id})}
 const dragRoot=useBuildDrag(state.dragAndDrop,{state,disabled,action:drop=>{if(drop.type==='scrap-equipped'){requestEquippedScrap(drop.wheelId,drop.position,drop.slotId);return false}return requestAction(drop)},dropped:(item,target)=>{
  if(target.kind==='scrap')return
  if(target.kind==='inventory'){setRemembered(previous=>({...previous,inventoryId:item.id,position:null,lastSelected:'list-slot',lastSlotSource:'list-slot'}));return}
  setRemembered(previous=>({...previous,wheelId:item.kind==='wheel'?item.id:'wheelId' in target?target.wheelId:previous.wheelId,buildPosition:target.kind==='empty'?target.position:physicalPosition,position:item.kind==='slot'?target.position:null,lastSelected:item.kind==='wheel'?'list-wheel':'wheel-position',lastSlotSource:'wheel-position'}))
 }})
 const cycleIndex=kind==='wheel'?physicalPosition:index.activeIds.indexOf(wheel?.id??''),cycleCount=kind==='wheel'?positions.length:index.activeIds.length
 const canAdd=selectedWheel&&wheelDefinition(selectedWheel).roles.includes('support')&&!index.active.has(selectedWheel.id)&&index.activeIds.length-1<capacity
 return <SlotValueProvider mode={valueMode} wheelId={wheel?.id}><section ref={dragRoot} className={'screen build-screen'+(state.dragAndDrop?' build-drag-enabled':'')}>
  <div className="screen-heading"><h1>Build{state.pending&&<small className="build-spin-warning">Cannot be edited during a wheel spin</small>}</h1><ClearNotifications state={state} context="Build" action={action} disabled={notificationsDisabled}/></div>
  <ItemTabs idPrefix="build-items" action={action} state={state} context="Build" kind={kind} select={setKind}/>
  <div className="collection-panel" id="build-items-panel" role="tabpanel" aria-labelledby={'build-items-tab-'+kind}><div className="split-screen build-columns">
   {kind==='slot'?<SlotList revealRequest={focusRequest} highlightRecent={lastSelected==='list-slot'} state={state} selectedId={inventoryId} onSelect={id=>chooseItem('slot',id)} notificationContext="Build" revealId={selection?.kind==='slot'?selection.id:undefined} compact availableOnly/>:<WheelList revealRequest={focusRequest} highlightRecent={lastSelected==='list-wheel'} state={state} selectedId={ownedWheelId} onSelect={id=>chooseItem('wheel',id)} notificationContext="Build" revealId={selection?.kind==='wheel'?selection.id:undefined} compact/>}
   <article data-build-workbench={state.dragAndDrop?wheel?.id??'empty-'+physicalPosition:undefined} className="wheel-workbench" aria-label="Wheel Workbench">
    <div className={'build-actions'+(kind==='slot'&&scrapUnlocked(state,'slot')?' with-scrap':'')}>
     <button disabled={disabled||!!problem||activeEdit} title={problem??'Replace the loaded selection.'} onClick={()=>{if(kind==='slot'&&wheel)action({type:'swap',wheelId:wheel.id,position:position!,inventorySlotId:inventoryId!});else if(wheelAction&&requestAction(wheelAction)){setWheelId(selectedWheel!.id);setPosition(null)}}}>{wheel?'Replace':'Equip'}</button>
     <button disabled={disabled||activeEdit||!wheel||(kind==='slot'?!slotId:wheel.id===state.loadout.mainWheelId)} onClick={()=>{if(wheel)action(kind==='slot'?{type:'remove-slot',wheelId:wheel.id,position:position!}:{type:'remove-wheel',wheelId:wheel.id});setPosition(null)}}>Remove</button>
     <button disabled={!openId} title={openName?'Open '+openName+' in Inventory.':'Select an item to open.'} onClick={()=>{if(openId)openItem(kind,openId)}}>Open</button>
     {kind==='wheel'&&<button disabled={disabled||activeEdit||!wheel||!wheel.slots.some(Boolean)} onClick={()=>{if(wheel)action({type:'remove-all-slots',wheelId:wheel.id});setPosition(null)}}>Remove All</button>}
     {kind==='slot'&&scrapUnlocked(state,'slot')&&<button data-build-scrap={state.dragAndDrop?'true':undefined} disabled={disabled||!!scrapReason} title={scrapReason??'Scrap the selected equipped slot.'} onClick={()=>{if(slotId&&wheel&&!scrapReason)requestEquippedScrap(wheel.id,position!,slotId)}}>Scrap Equipped Slot</button>}
    </div>
    {wheel&&frame?<><p className="capacity-readout">Capacity: {formatNumber(index.used(wheel))} / {formatNumber(wheelCapacity(wheel,state))}<span>Slots: {formatNumber(wheel.slots.filter(Boolean).length)} / {formatNumber(frame.maxSlots)}</span></p>
     <WheelView dropTarget={state.dragAndDrop} valueMode={valueMode} onToggleValues={()=>setValueMode(valueMode==='base'?'effective':'base')} wheel={wheel} state={state} main editor onSelect={kind==='slot'?choosePosition:undefined} recentPosition={lastSelected==='wheel-position'} selectedPosition={kind==='slot'?position:null} disabled={disabled}/>
     <h2 className="build-level">Level {formatNumber(wheel.level)}</h2><p className="wheel-effects">[<WheelProduction level={wheel.level} type={frame.type}/>]</p></>:<figure className="wheel-stage empty-wheel-stage"><svg viewBox="0 0 320 340" data-build-wheel="empty" data-build-empty-position={physicalPosition} role="img" aria-label={'Empty wheel position '+(physicalPosition+1)}><circle className="wheel-rim" cx="160" cy="160" r="145"/><text x="160" y="155" textAnchor="middle">Empty Wheel Position</text><text x="160" y="183" textAnchor="middle">Drop a support wheel here</text></svg></figure>}
    {kind==='wheel'&&canAdd&&wheel&&<button className="add-support" disabled={disabled||activeEdit} onClick={()=>{const destination=positions.findIndex((id,i)=>i>0&&id===null);action({type:'add-wheel',wheelId:selectedWheel!.id,position:destination-1});setRemembered(previous=>({...previous,wheelId:selectedWheel!.id,buildPosition:destination,position:null}))}}>Add Support{(state.guide.step!==7||selectedWheel?.id===secondSupportId)&&<GuideBadge state={state} target="build:add-support"/>}</button>}
    <p className="support-capacity">Active Supports: {formatNumber(index.activeIds.length-1)} / {formatNumber(capacity)}</p>
    {supportIndex>=0&&wheel&&<div className="support-order"><span>Support Order: {formatNumber(supportIndex+1)}</span><button disabled={disabled||activeEdit||supportIndex===0} onClick={()=>{action({type:'reorder',wheelId:wheel.id,direction:-1});setRemembered(p=>({...p,buildPosition:supportIndex}))}}>Move Earlier</button><button disabled={disabled||activeEdit||supportIndex===capacity-1} onClick={()=>{action({type:'reorder',wheelId:wheel.id,direction:1});setRemembered(p=>({...p,buildPosition:supportIndex+2}))}}>Move Later</button></div>}
    <div className="wheel-cycle"><button onClick={()=>cycle(-1)} aria-label="Previous Active Wheel">◀ Previous</button><span>{formatNumber(cycleIndex+1)} / {formatNumber(cycleCount)}</span><button onClick={()=>cycle(1)} aria-label="Next Active Wheel">Next ▶</button></div>
   </article>
  </div></div>
  {state.dragAndDrop&&wheel&&<div hidden aria-hidden="true">{wheel.slots.map(id=>{const slot=id?index.slots.get(id):null;return slot?<span key={slot.id} data-build-thumbnail={slot.id}><ItemThumbnail color={slotColor(slot)} effect={slotDefinition(slot).effect} tier={slot.tier} quality={slot.quality} purity={slot.purity}/></span>:null})}</div>}
  {scrapping&&<ScrapDialog names={[index.slots.get(scrapping.id)?.name??scrapping.id]} warning={scrapping.warning} problem={confirmProblem??(changedScrap?'Your collection changed. Review the slot again.':null)} disabled={disabled} cancel={()=>setScrapping(null)} confirm={()=>{action({type:'scrap-equipped',wheelId:scrapping.wheelId,position:scrapping.position,slotId:scrapping.id,confirmedCount:scrapping.warning.count});setScrapping(null)}}/>}
  {replacing&&<WheelReplacementDialog disabled={disabled} problem={replaceProblem} cancel={()=>setReplacing(null)} confirm={()=>{if(replaceProblem)return;action({...replacing.action,confirmedSlots:replacing.slots});setWheelId(replacing.action.selectedWheelId);setPosition(null);setReplacing(null)}}/>}
 </section></SlotValueProvider>
}
