import {useState} from 'react'
import {useBuildDrag} from './useBuildDrag'
import {ItemThumbnail} from './ItemThumbnail'
import {equippedScrapProblem,scrapConfirmation,scrapUnlocked} from '../game/scrapping'
import {ScrapDialog} from './ScrapDialog'
import type {ScrapWarning} from '../game/scrapping'
import {reconcileBuildMemory} from './buildMemory'
import type {BuildMemory} from './uiSession'
import {useOwnershipIndex} from './ownershipContext'
import {SlotValueContext} from './slotValueDisplay'
import { secondSupportId } from '../game/guide'
import { GuideBadge } from './GuideBadge'
import { spinEditProblem } from '../game/actionRules'
import { ClearNotifications } from './ClearNotifications'
import { useFormatting } from './useFormatting'
import { buildFocus } from './itemSelection'
import type { ItemSelection } from './itemSelection'
import { useUiState } from './uiSession'
import { replacementProblem, slotColor, slotDefinition, wheelCapacity, wheelDefinition, wheelSwapProblem } from '../game/entities'
import { WheelProduction } from './WheelProduction'
import { supportCapacity } from '../game/progression'
import type { Action, GameState } from '../game/types'
import { SlotList } from './SlotList'
import { WheelList } from './WheelList'
import { WheelView } from './WheelView'
import { ItemTabs } from './ItemTabs'

export function BuildEditor({ state, disabled, action, openItem, selection = null, focusRequest=0, notificationsDisabled = false }: { state: GameState; disabled: boolean; action: (a: Action) => void; openItem: (kind: 'slot' | 'wheel', id: string) => void; selection?: ItemSelection; notificationsDisabled?:boolean; focusRequest?:number }) {
  const { formatNumber } = useFormatting()
  const [scrapping,setScrapping]=useState<{wheelId:string;position:number;id:string;warning:ScrapWarning}|null>(null)
  const [valueMode,setValueMode]=useUiState('itemValues',previous=>previous??'effective')
  const index=useOwnershipIndex(state)
  const [stored,setStored]=useUiState('build',previous=>{
    if(previous&&(!selection||previous.request===focusRequest))return previous
    const initial = buildFocus(state, selection)
    const source=initial.kind==='wheel'?'list-wheel':initial.position===null?'list-slot':'wheel-position'
    return {...initial,request:focusRequest,lastSelected:source,lastSlotSource:source==='list-wheel'?'list-slot':source}
  })
  const remembered=reconcileBuildMemory(state,stored,index)
  const setRemembered=(update:(previous:BuildMemory)=>BuildMemory)=>setStored(previous=>update(reconcileBuildMemory(state,previous,index)))
  const {kind,wheelId,position,inventoryId,ownedWheelId,lastSelected}=remembered
  const setKind=(kind:'slot'|'wheel')=>setRemembered(previous=>({...previous,kind,lastSelected:kind==='slot'?previous.lastSlotSource:'list-wheel'}))
  const setWheelId=(wheelId:string)=>setRemembered(previous=>({...previous,wheelId}))
  const setPosition=(position:number|null)=>setRemembered(previous=>({...previous,position}))
  const choosePosition=(position:number)=>setRemembered(previous=>({...previous,position,lastSelected:'wheel-position',lastSlotSource:'wheel-position'}))
  const setInventoryId=(inventoryId:string)=>setRemembered(previous=>({...previous,inventoryId,lastSelected:'list-slot',lastSlotSource:'list-slot'}))
  const setOwnedWheelId=(ownedWheelId:string)=>setRemembered(previous=>({...previous,ownedWheelId,lastSelected:'list-wheel'}))
  const wheels=index.activeIds.map(id=>index.wheels.get(id)!)
  const wheel = wheels.find(w => w.id === wheelId) ?? wheels[0]
  const frame = wheelDefinition(wheel), wheelIndex = wheels.indexOf(wheel), slotId = position === null ? null : wheel.slots[position] ?? null
  const problem = kind === 'wheel' ? ownedWheelId ? wheelSwapProblem(state, wheel.id, ownedWheelId) : 'Select an owned wheel.' : position === null ? 'Select a position on the wheel.' : !inventoryId ? 'Select an available slot.' : replacementProblem(state, wheel, position, inventoryId)
  const supportIndex = state.loadout.supportWheelIds.indexOf(wheel.id), selectedWheel = state.wheels.find(w => w.id === ownedWheelId)
  const canAdd = selectedWheel && wheelDefinition(selectedWheel).roles.includes('support') && !index.active.has(selectedWheel.id)
  const openId=kind==='wheel'?(lastSelected==='list-wheel'?selectedWheel?.id??null:wheel.id):lastSelected==='list-slot'?(state.slots.some(s=>s.id===inventoryId)?inventoryId:null):slotId
  const openName=kind==='wheel'?state.wheels.find(w=>w.id===openId)?.name:state.slots.find(s=>s.id===openId)?.name
  const activeEdit=!!state.pending&&index.active.has(wheel.id)
  const scrapReason=slotId?equippedScrapProblem(state,wheel.id,position!,slotId):'Select an equipped slot.'
  const confirmProblem=scrapping?equippedScrapProblem(state,scrapping.wheelId,scrapping.position,scrapping.id):null
  const changedScrap=!!scrapping&&!confirmProblem&&scrapConfirmation(state,'slot',scrapping.id).count!==scrapping.warning.count
  const cycle = (direction: number) => { setWheelId(wheels[(wheelIndex + direction + wheels.length) % wheels.length].id); setPosition(null) }
  const requestEquippedScrap=(wheelId:string,position:number,id:string)=>{
    if(disabled||equippedScrapProblem(state,wheelId,position,id))return
    const warning=scrapConfirmation(state,'slot',id)
    if(state.confirmScrapping)setScrapping({wheelId,position,id,warning})
    else action({type:'scrap-equipped',wheelId,position,slotId:id})
  }
  const dragRoot=useBuildDrag(state.dragAndDrop,{state,disabled,action:drop=>{
    if(drop.type==='scrap-equipped')requestEquippedScrap(drop.wheelId,drop.position,drop.slotId)
    else action(drop)
  },dropped:(item,target)=>{
    if(target.kind==='scrap')return
    if(target.kind==='inventory'){setRemembered(previous=>({...previous,inventoryId:item.id,position:null,lastSelected:'list-slot',lastSlotSource:'list-slot'}));return}
    setRemembered(previous=>({...previous,wheelId:item.kind==='wheel'?item.id:target.wheelId,position:item.kind==='slot'?target.position:null,lastSelected:item.kind==='wheel'?'list-wheel':'wheel-position',lastSlotSource:'wheel-position'}))
  }})
  return <SlotValueContext.Provider value={{mode:valueMode,wheelId:wheel.id}}><section ref={dragRoot} className={'screen build-screen'+(state.dragAndDrop?' build-drag-enabled':'')}><div className="screen-heading"><h1>Build{state.pending&&<small className="build-spin-warning">Cannot be edited during a wheel spin</small>}</h1><ClearNotifications state={state} context="Build" action={action} disabled={notificationsDisabled} /></div>
    <ItemTabs idPrefix="build-items" action={action} state={state} context="Build" kind={kind} select={setKind} />
    <div className="collection-panel" id="build-items-panel" role="tabpanel" aria-labelledby={'build-items-tab-'+kind}><div className="split-screen build-columns">

      {kind === 'slot' ? <SlotList key={wheel.id} buildWheel={{id:wheel.id,type:frame.type}} revealRequest={focusRequest} highlightRecent={lastSelected==='list-slot'} state={state} selectedId={inventoryId} onSelect={id => { setInventoryId(id); if (state.notifications.buildSlots.includes(id)) action({ type: 'seen-item', group: 'buildSlots', id }) }} notificationContext="Build" revealId={selection?.kind === 'slot' ? selection.id : undefined} compact availableOnly /> : <WheelList revealRequest={focusRequest} highlightRecent={lastSelected==='list-wheel'} state={state} selectedId={ownedWheelId} onSelect={id => { setOwnedWheelId(id); if (state.notifications.buildWheels.includes(id)) action({ type: 'seen-item', group: 'buildWheels', id }) }} notificationContext="Build" revealId={selection?.kind === 'wheel' ? selection.id : undefined} compact />}
      <article data-build-workbench={state.dragAndDrop?wheel.id:undefined} className="wheel-workbench" aria-label="Wheel Workbench">
        <div className={'build-actions'+(kind==='slot'&&scrapUnlocked(state,'slot')?' with-scrap':'')}><button disabled={disabled || !!problem || !!spinEditProblem(state,kind==='slot'?{type:'swap',wheelId:wheel.id,position:position??0,inventorySlotId:inventoryId??''}:{type:'swap-wheel',activeWheelId:wheel.id,selectedWheelId:ownedWheelId??''})} title={problem ?? 'Replace the loaded selection.'} onClick={() => {
          if (kind === 'slot') action({ type: 'swap', wheelId: wheel.id, position: position!, inventorySlotId: inventoryId! })
          else { action({ type: 'swap-wheel', activeWheelId: wheel.id, selectedWheelId: ownedWheelId! }); setWheelId(ownedWheelId!); setPosition(null) }
        }}>Replace</button><button disabled={disabled || activeEdit || (kind === 'slot' ? !slotId : wheel.id === state.loadout.mainWheelId || !index.active.has(wheel.id))} onClick={() => { action(kind === 'slot' ? { type: 'remove-slot', wheelId: wheel.id, position: position! } : { type: 'remove-wheel', wheelId: wheel.id }); setPosition(null) }}>Remove</button><button disabled={!openId} title={openName?'Open '+openName+' in Inventory.':'Select an item to open.'} onClick={() => {if(openId)openItem(kind,openId)}}>Open</button>{kind==='slot'&&scrapUnlocked(state,'slot')&&<button data-build-scrap={state.dragAndDrop?'true':undefined} disabled={disabled||!!scrapReason} title={scrapReason??'Scrap the selected equipped slot.'} onClick={()=>{if(slotId&&!scrapReason)requestEquippedScrap(wheel.id,position!,slotId)}}>Scrap Equipped Slot</button>}</div>
        <p className="capacity-readout">Capacity: {formatNumber(index.used(wheel))} / {formatNumber(wheelCapacity(wheel))}<span>Slots: {formatNumber(wheel.slots.filter(Boolean).length)} / {formatNumber(frame.maxSlots)}</span></p>
        <WheelView dropTarget={state.dragAndDrop} valueMode={valueMode} onToggleValues={()=>setValueMode(valueMode==='base'?'effective':'base')} wheel={wheel} state={state} main editor onSelect={kind === 'slot' ? choosePosition : undefined} recentPosition={lastSelected==='wheel-position'} selectedPosition={kind === 'slot' ? position : null} disabled={disabled} />
        <h2 className="build-level">Level {formatNumber(wheel.level)}</h2><p className="wheel-effects">[<WheelProduction level={wheel.level} type={frame.type} />]</p>
        {kind === 'wheel' && canAdd && <button className="add-support" disabled={disabled || !!state.pending || state.loadout.supportWheelIds.length >= supportCapacity(state.upgrades)} onClick={() => { action({ type: 'add-wheel', wheelId: selectedWheel!.id }); setWheelId(selectedWheel!.id) }}>Add Support{(state.guide.step!==7||selectedWheel?.id===secondSupportId)&&<GuideBadge state={state} target="build:add-support" />}</button>}
        <p className="support-capacity">Active Supports: {formatNumber(state.loadout.supportWheelIds.length)} / {formatNumber(supportCapacity(state.upgrades))}</p>
        {supportIndex >= 0 && <div className="support-order"><span>Support Order: {formatNumber(supportIndex + 1)}</span><button disabled={disabled || !!state.pending || supportIndex === 0} onClick={() => action({ type: 'reorder', wheelId: wheel.id, direction: -1 })}>Move Earlier</button><button disabled={disabled || supportIndex === state.loadout.supportWheelIds.length - 1} onClick={() => action({ type: 'reorder', wheelId: wheel.id, direction: 1 })}>Move Later</button></div>}
        <div className="wheel-cycle"><button onClick={() => cycle(-1)} aria-label="Previous Active Wheel">◀ Previous</button><span>{formatNumber(wheelIndex + 1)} / {formatNumber(wheels.length)}</span><button onClick={() => cycle(1)} aria-label="Next Active Wheel">Next ▶</button></div>
      </article>
    </div></div>
  {state.dragAndDrop&&<div hidden aria-hidden="true">{wheel.slots.map(id=>{const slot=id?index.slots.get(id):null;return slot?<span key={slot.id} data-build-thumbnail={slot.id}><ItemThumbnail color={slotColor(slot)} effect={slotDefinition(slot).effect} tier={slot.tier} quality={slot.quality} purity={slot.purity}/></span>:null})}</div>}
  {scrapping&&<ScrapDialog names={[state.slots.find(s=>s.id===scrapping.id)?.name??scrapping.id]} warning={scrapping.warning} problem={confirmProblem??(changedScrap?'Your collection changed. Review the slot again.':null)} disabled={disabled} cancel={()=>setScrapping(null)} confirm={()=>{action({type:'scrap-equipped',wheelId:scrapping.wheelId,position:scrapping.position,slotId:scrapping.id,confirmedCount:scrapping.warning.count});setScrapping(null)}}/>}
  </section></SlotValueContext.Provider>
}
