import {SlotValueContext} from './slotValueDisplay'
import { secondSupportId } from '../game/guide'
import { GuideBadge } from './GuideBadge'
import { spinEditProblem } from '../game/actionRules'
import { ClearNotifications } from './ClearNotifications'
import { useFormatting } from './useFormatting'
import { buildFocus } from './itemSelection'
import type { ItemSelection } from './itemSelection'
import { useUiState } from './uiSession'
import { activeWheels, replacementProblem, usedCapacity, wheelCapacity, wheelDefinition, wheelSwapProblem } from '../game/entities'
import { WheelProduction } from './WheelProduction'
import { supportCapacity } from '../game/progression'
import type { Action, GameState } from '../game/types'
import { SlotList } from './SlotList'
import { WheelList } from './WheelList'
import { WheelView } from './WheelView'
import { ItemTabs } from './ItemTabs'

export function BuildEditor({ state, disabled, action, openItem, selection = null, focusRequest=0, notificationsDisabled = false }: { state: GameState; disabled: boolean; action: (a: Action) => void; openItem: (kind: 'slot' | 'wheel', id: string) => void; selection?: ItemSelection; notificationsDisabled?:boolean; focusRequest?:number }) {
  const { formatNumber } = useFormatting()
  const [valueMode,setValueMode]=useUiState('itemValues',previous=>previous??'effective')
  const initial = buildFocus(state, selection)
  const [remembered,setRemembered]=useUiState('build',previous=>{
    if(previous&&(!selection||previous.request===focusRequest))return previous
    const source=initial.kind==='wheel'?'list-wheel':initial.position===null?'list-slot':'wheel-position'
    return {...initial,request:focusRequest,lastSelected:source,lastSlotSource:source==='list-wheel'?'list-slot':source}
  })
  const {kind,wheelId,position,inventoryId,ownedWheelId,lastSelected}=remembered
  const setKind=(kind:'slot'|'wheel')=>setRemembered(previous=>({...previous,kind,lastSelected:kind==='slot'?previous.lastSlotSource:'list-wheel'}))
  const setWheelId=(wheelId:string)=>setRemembered(previous=>({...previous,wheelId}))
  const setPosition=(position:number|null)=>setRemembered(previous=>({...previous,position}))
  const choosePosition=(position:number)=>setRemembered(previous=>({...previous,position,lastSelected:'wheel-position',lastSlotSource:'wheel-position'}))
  const setInventoryId=(inventoryId:string)=>setRemembered(previous=>({...previous,inventoryId,lastSelected:'list-slot',lastSlotSource:'list-slot'}))
  const setOwnedWheelId=(ownedWheelId:string)=>setRemembered(previous=>({...previous,ownedWheelId,lastSelected:'list-wheel'}))
  const wheels = activeWheels(state)
  const inactive = state.wheels.find(w => w.id === wheelId && !wheels.some(active => active.id === w.id))
  if (inactive) wheels.push(inactive)
  const wheel = wheels.find(w => w.id === wheelId) ?? wheels[0]
  const frame = wheelDefinition(wheel), wheelIndex = wheels.indexOf(wheel), slotId = position === null ? null : wheel.slots[position] ?? null
  const problem = kind === 'wheel' ? ownedWheelId ? wheelSwapProblem(state, wheel.id, ownedWheelId) : 'Select an owned wheel.' : position === null ? 'Select a position on the wheel.' : !inventoryId ? 'Select an available slot.' : replacementProblem(state, wheel, position, inventoryId)
  const supportIndex = state.loadout.supportWheelIds.indexOf(wheel.id), selectedWheel = state.wheels.find(w => w.id === ownedWheelId)
  const canAdd = selectedWheel && wheelDefinition(selectedWheel).roles.includes('support') && !activeWheels(state).some(w => w.id === selectedWheel.id)
  const openId=kind==='wheel'?(lastSelected==='list-wheel'?selectedWheel?.id??null:wheel.id):lastSelected==='list-slot'?(state.slots.some(s=>s.id===inventoryId)?inventoryId:null):slotId
  const openName=kind==='wheel'?state.wheels.find(w=>w.id===openId)?.name:state.slots.find(s=>s.id===openId)?.name
  const activeEdit=!!state.pending&&activeWheels(state).some(w=>w.id===wheel.id)
  const cycle = (direction: number) => { setWheelId(wheels[(wheelIndex + direction + wheels.length) % wheels.length].id); setPosition(null) }
  return <SlotValueContext.Provider value={{mode:valueMode,wheelId:wheel.id}}><section className="screen build-screen"><div className="screen-heading"><h1>Build{state.pending&&<small className="build-spin-warning">Cannot be edited during a wheel spin</small>}</h1><ClearNotifications state={state} context="Build" action={action} disabled={notificationsDisabled} /></div>
    <ItemTabs action={action} state={state} context="Build" kind={kind} select={setKind} />
    <div className="collection-panel"><div className="split-screen build-columns">

      {kind === 'slot' ? <SlotList key={wheel.id} buildWheel={{id:wheel.id,type:frame.type}} revealRequest={focusRequest} highlightRecent={lastSelected==='list-slot'} state={state} selectedId={inventoryId} onSelect={id => { setInventoryId(id); if (state.notifications.buildSlots.includes(id)) action({ type: 'seen-item', group: 'buildSlots', id }) }} notificationContext="Build" revealId={selection?.kind === 'slot' ? selection.id : undefined} compact availableOnly /> : <WheelList revealRequest={focusRequest} highlightRecent={lastSelected==='list-wheel'} state={state} selectedId={ownedWheelId} onSelect={id => { setOwnedWheelId(id); if (state.notifications.buildWheels.includes(id)) action({ type: 'seen-item', group: 'buildWheels', id }) }} notificationContext="Build" revealId={selection?.kind === 'wheel' ? selection.id : undefined} compact />}
      <article className="wheel-workbench" aria-label="Wheel Workbench">
        <div className="build-actions"><button disabled={disabled || !!problem || !!spinEditProblem(state,kind==='slot'?{type:'swap',wheelId:wheel.id,position:position??0,inventorySlotId:inventoryId??''}:{type:'swap-wheel',activeWheelId:wheel.id,selectedWheelId:ownedWheelId??''})} title={problem ?? 'Replace the loaded selection.'} onClick={() => {
          if (kind === 'slot') action({ type: 'swap', wheelId: wheel.id, position: position!, inventorySlotId: inventoryId! })
          else { action({ type: 'swap-wheel', activeWheelId: wheel.id, selectedWheelId: ownedWheelId! }); setWheelId(ownedWheelId!); setPosition(null) }
        }}>Replace</button><button disabled={disabled || activeEdit || (kind === 'slot' ? !slotId : wheel.id === state.loadout.mainWheelId || !activeWheels(state).some(w => w.id === wheel.id))} onClick={() => { action(kind === 'slot' ? { type: 'remove-slot', wheelId: wheel.id, position: position! } : { type: 'remove-wheel', wheelId: wheel.id }); setPosition(null) }}>Remove</button><button disabled={!openId} title={openName?'Open '+openName+' in Inventory.':'Select an item to open.'} onClick={() => {if(openId)openItem(kind,openId)}}>Open</button></div>
        <p className="capacity-readout">Capacity: {formatNumber(usedCapacity(state, wheel))} / {formatNumber(wheelCapacity(wheel))}<span>Slots: {formatNumber(wheel.slots.filter(Boolean).length)} / {formatNumber(frame.maxSlots)}</span></p>
        <WheelView valueMode={valueMode} onToggleValues={()=>setValueMode(valueMode==='base'?'effective':'base')} wheel={wheel} state={state} main editor onSelect={kind === 'slot' ? choosePosition : undefined} recentPosition={lastSelected==='wheel-position'} selectedPosition={kind === 'slot' ? position : null} disabled={disabled} />
        <h2 className="build-level">Level {formatNumber(wheel.level)}</h2><p className="wheel-effects">[<WheelProduction level={wheel.level} type={frame.type} />]</p>
        {kind === 'wheel' && canAdd && <button className="add-support" disabled={disabled || !!state.pending || state.loadout.supportWheelIds.length >= supportCapacity(state.upgrades)} onClick={() => { action({ type: 'add-wheel', wheelId: selectedWheel!.id }); setWheelId(selectedWheel!.id) }}>Add Support{(state.guide.step!==7||selectedWheel?.id===secondSupportId)&&<GuideBadge state={state} target="build:add-support" />}</button>}
        <p className="support-capacity">Active Supports: {formatNumber(state.loadout.supportWheelIds.length)} / {formatNumber(supportCapacity(state.upgrades))}</p>
        {supportIndex >= 0 && <div className="support-order"><span>Support Order: {formatNumber(supportIndex + 1)}</span><button disabled={disabled || !!state.pending || supportIndex === 0} onClick={() => action({ type: 'reorder', wheelId: wheel.id, direction: -1 })}>Move Earlier</button><button disabled={disabled || supportIndex === state.loadout.supportWheelIds.length - 1} onClick={() => action({ type: 'reorder', wheelId: wheel.id, direction: 1 })}>Move Later</button></div>}
        <div className="wheel-cycle"><button onClick={() => cycle(-1)} aria-label="Previous Active Wheel">◀ Previous</button><span>{formatNumber(wheelIndex + 1)} / {formatNumber(wheels.length)}</span><button onClick={() => cycle(1)} aria-label="Next Active Wheel">Next ▶</button></div>
      </article>
    </div></div>
  </section></SlotValueContext.Provider>
}
