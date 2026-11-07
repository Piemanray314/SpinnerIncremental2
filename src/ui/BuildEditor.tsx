import { secondSupportId } from '../game/guide'
import { GuideBadge } from './GuideBadge'
import { spinEditProblem } from '../game/actionRules'
import { ClearNotifications } from './ClearNotifications'
import { useFormatting } from './useFormatting'
import { buildFocus } from './itemSelection'
import type { ItemSelection } from './itemSelection'
import { useState } from 'react'
import { activeWheels, replacementProblem, usedCapacity, wheelCapacity, wheelDefinition, wheelSwapProblem } from '../game/entities'
import { wheelMultiplier } from '../game/trace'
import { supportCapacity } from '../game/progression'
import type { Action, GameState } from '../game/types'
import { SlotList } from './SlotList'
import { WheelList } from './WheelList'
import { WheelView } from './WheelView'
import { ItemTabs } from './ItemTabs'

export function BuildEditor({ state, disabled, action, openItem, selection = null, notificationsDisabled = false }: { state: GameState; disabled: boolean; action: (a: Action) => void; openItem: (kind: 'slot' | 'wheel', id: string) => void; selection?: ItemSelection; notificationsDisabled?:boolean }) {
  const { formatMultiplier, formatNumber } = useFormatting()
  const initial = buildFocus(state, selection)
  const [kind, setKind] = useState<'slot' | 'wheel'>(initial.kind), [wheelId, setWheelId] = useState(initial.wheelId)
  const [position, setPosition] = useState<number | null>(initial.position), [inventoryId, setInventoryId] = useState<string | null>(initial.inventoryId)
  const [ownedWheelId, setOwnedWheelId] = useState<string | null>(initial.ownedWheelId)
  const wheels = activeWheels(state)
  const inactive = state.wheels.find(w => w.id === wheelId && !wheels.some(active => active.id === w.id))
  if (inactive) wheels.push(inactive)
  const wheel = wheels.find(w => w.id === wheelId) ?? wheels[0]
  const frame = wheelDefinition(wheel), wheelIndex = wheels.indexOf(wheel), slotId = position === null ? null : wheel.slots[position] ?? null
  const problem = kind === 'wheel' ? ownedWheelId ? wheelSwapProblem(state, wheel.id, ownedWheelId) : 'Select an owned wheel.' : position === null ? 'Select a position on the wheel.' : !inventoryId ? 'Select an available slot.' : replacementProblem(state, wheel, position, inventoryId)
  const supportIndex = state.loadout.supportWheelIds.indexOf(wheel.id), selectedWheel = state.wheels.find(w => w.id === ownedWheelId)
  const canAdd = selectedWheel && wheelDefinition(selectedWheel).roles.includes('support') && !activeWheels(state).some(w => w.id === selectedWheel.id)
  const activeEdit=!!state.pending&&activeWheels(state).some(w=>w.id===wheel.id)
  const cycle = (direction: number) => { setWheelId(wheels[(wheelIndex + direction + wheels.length) % wheels.length].id); setPosition(null) }
  return <section className="screen build-screen"><div className="screen-heading"><h1>Build</h1><ClearNotifications state={state} context="Build" action={action} disabled={notificationsDisabled} /></div>
    <ItemTabs action={action} state={state} context="Build" kind={kind} select={setKind} />
    <div className="collection-panel"><div className="split-screen build-columns">

      {kind === 'slot' ? <SlotList state={state} selectedId={inventoryId} onSelect={id => { setInventoryId(id); if (state.notifications.buildSlots.includes(id)) action({ type: 'seen-item', group: 'buildSlots', id }) }} notificationContext="Build" revealId={selection?.kind === 'slot' ? selection.id : undefined} compact availableOnly /> : <WheelList state={state} selectedId={ownedWheelId} onSelect={id => { setOwnedWheelId(id); if (state.notifications.buildWheels.includes(id)) action({ type: 'seen-item', group: 'buildWheels', id }) }} notificationContext="Build" revealId={selection?.kind === 'wheel' ? selection.id : undefined} compact />}
      <article className="wheel-workbench" aria-label="Wheel Workbench">
        <div className="build-actions"><button disabled={disabled || !!problem || !!spinEditProblem(state,kind==='slot'?{type:'swap',wheelId:wheel.id,position:position??0,inventorySlotId:inventoryId??''}:{type:'swap-wheel',activeWheelId:wheel.id,selectedWheelId:ownedWheelId??''})} title={problem ?? 'Replace the loaded selection.'} onClick={() => {
          if (kind === 'slot') action({ type: 'swap', wheelId: wheel.id, position: position!, inventorySlotId: inventoryId! })
          else { action({ type: 'swap-wheel', activeWheelId: wheel.id, selectedWheelId: ownedWheelId! }); setWheelId(ownedWheelId!); setPosition(null) }
        }}>Replace</button><button disabled={disabled || activeEdit || (kind === 'slot' ? !slotId : wheel.id === state.loadout.mainWheelId || !activeWheels(state).some(w => w.id === wheel.id))} onClick={() => { action(kind === 'slot' ? { type: 'remove-slot', wheelId: wheel.id, position: position! } : { type: 'remove-wheel', wheelId: wheel.id }); setPosition(null) }}>Remove</button><button disabled={kind === 'slot' && !slotId} onClick={() => openItem(kind, kind === 'slot' ? slotId! : wheel.id)}>Open</button></div>
        <p className="capacity-readout">Capacity: {formatNumber(usedCapacity(state, wheel))} / {formatNumber(wheelCapacity(wheel))}<span>Slots: {formatNumber(wheel.slots.filter(Boolean).length)} / {formatNumber(frame.maxSlots)}</span></p>
        <WheelView wheel={wheel} state={state} main editor onSelect={kind === 'slot' ? setPosition : undefined} selectedPosition={kind === 'slot' ? position : null} disabled={disabled} />
        <h2 className="build-level">Level {formatNumber(wheel.level)}</h2><p className="wheel-effects" title={formatMultiplier(wheelMultiplier(wheel.level, frame.type), { display: 'exact' })}>[{formatMultiplier(wheelMultiplier(wheel.level, frame.type))} Bonus to All Eligible Slots]</p>
        {kind === 'wheel' && canAdd && <button className="add-support" disabled={disabled || !!state.pending || state.loadout.supportWheelIds.length >= supportCapacity(state.upgrades)} onClick={() => { action({ type: 'add-wheel', wheelId: selectedWheel!.id }); setWheelId(selectedWheel!.id) }}>Add Support{(state.guide.step!==7||selectedWheel?.id===secondSupportId)&&<GuideBadge state={state} target="build:add-support" />}</button>}
        <p className="support-capacity">Active Supports: {formatNumber(state.loadout.supportWheelIds.length)} / {formatNumber(supportCapacity(state.upgrades))}</p>
        {supportIndex >= 0 && <div className="support-order"><span>Support Order: {formatNumber(supportIndex + 1)}</span><button disabled={disabled || !!state.pending || supportIndex === 0} onClick={() => action({ type: 'reorder', wheelId: wheel.id, direction: -1 })}>Move Earlier</button><button disabled={disabled || supportIndex === state.loadout.supportWheelIds.length - 1} onClick={() => action({ type: 'reorder', wheelId: wheel.id, direction: 1 })}>Move Later</button></div>}
        <div className="wheel-cycle"><button onClick={() => cycle(-1)} aria-label="Previous Active Wheel">◀ Previous</button><span>{formatNumber(wheelIndex + 1)} / {formatNumber(wheels.length)}</span><button onClick={() => cycle(1)} aria-label="Next Active Wheel">Next ▶</button></div>
      </article>
    </div></div>
  </section>
}
