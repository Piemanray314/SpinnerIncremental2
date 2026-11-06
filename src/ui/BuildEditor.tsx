import { useFormatting } from './useFormatting'
import { useState } from 'react'
import { activeWheels, replacementProblem, usedCapacity, wheelDefinition, wheelSwapProblem } from '../game/entities'
import { wheelMultiplier } from '../game/trace'
import { supportCapacity } from '../game/progression'
import type { Action, GameState } from '../game/types'
import { SlotList } from './SlotList'
import { WheelList } from './WheelList'
import { WheelView } from './WheelView'
import { ItemTabs } from './ItemTabs'

export function BuildEditor({ state, disabled, action, openItem }: { state: GameState; disabled: boolean; action: (a: Action) => void; openItem: (kind: 'slot' | 'wheel', id: string) => void }) {
  const { formatMultiplier, formatNumber } = useFormatting()
  const [kind, setKind] = useState<'slot' | 'wheel'>('slot'), [wheelId, setWheelId] = useState(state.loadout.mainWheelId)
  const [position, setPosition] = useState<number | null>(null), [inventoryId, setInventoryId] = useState<string | null>(state.inventory[0] ?? null)
  const [ownedWheelId, setOwnedWheelId] = useState<string | null>(state.wheels[0].id)
  const wheels = activeWheels(state), wheel = wheels.find(w => w.id === wheelId) ?? wheels[0]
  const frame = wheelDefinition(wheel), wheelIndex = wheels.indexOf(wheel), slotId = position === null ? null : wheel.slots[position] ?? null
  const problem = kind === 'wheel' ? ownedWheelId ? wheelSwapProblem(state, wheel.id, ownedWheelId) : 'Select an owned wheel.' : position === null ? 'Select a position on the wheel.' : !inventoryId ? 'Select an available slot.' : replacementProblem(state, wheel, position, inventoryId)
  const supportIndex = state.loadout.supportWheelIds.indexOf(wheel.id), selectedWheel = state.wheels.find(w => w.id === ownedWheelId)
  const canAdd = selectedWheel && wheelDefinition(selectedWheel).roles.includes('support') && !wheels.some(w => w.id === selectedWheel.id)
  const cycle = (direction: number) => { setWheelId(wheels[(wheelIndex + direction + wheels.length) % wheels.length].id); setPosition(null) }
  return <section className="screen build-screen"><div className="build-scroll"><div className="screen-heading"><h1>Build</h1></div>
    <ItemTabs state={state} context="Build" kind={kind} select={setKind} />
    <div className="collection-panel"><div className="split-screen build-columns">

      {kind === 'slot' ? <SlotList state={state} selectedId={inventoryId} onSelect={id => { setInventoryId(id); if (state.notifications.buildSlots.includes(id)) action({ type: 'seen-item', group: 'buildSlots', id }) }} notificationContext="Build" compact availableOnly /> : <WheelList state={state} selectedId={ownedWheelId} onSelect={id => { setOwnedWheelId(id); if (state.notifications.buildWheels.includes(id)) action({ type: 'seen-item', group: 'buildWheels', id }) }} notificationContext="Build" compact />}
      <article className="wheel-workbench">
        <div className="build-actions"><button disabled={disabled || !!problem} title={problem ?? 'Replace the loaded selection.'} onClick={() => {
          if (kind === 'slot') action({ type: 'swap', wheelId: wheel.id, position: position!, inventorySlotId: inventoryId! })
          else { action({ type: 'swap-wheel', activeWheelId: wheel.id, selectedWheelId: ownedWheelId! }); setWheelId(ownedWheelId!); setPosition(null) }
        }}>Replace</button><button disabled={disabled || (kind === 'slot' ? !slotId : wheel.id === state.loadout.mainWheelId)} onClick={() => { action(kind === 'slot' ? { type: 'remove-slot', wheelId: wheel.id, position: position! } : { type: 'remove-wheel', wheelId: wheel.id }); setPosition(null) }}>Remove</button><button disabled={kind === 'slot' && !slotId} onClick={() => openItem(kind, kind === 'slot' ? slotId! : wheel.id)}>Open</button></div>
        <p className="capacity-readout">Capacity: {formatNumber(usedCapacity(state, wheel))} / {formatNumber(frame.maxCapacity)}<span>Slots: {formatNumber(wheel.slots.filter(Boolean).length)} / {formatNumber(frame.maxSlots)}</span></p>
        <WheelView wheel={wheel} state={state} main editor onSelect={kind === 'slot' ? setPosition : undefined} selectedPosition={kind === 'slot' ? position : null} disabled={disabled} />
        <h2 className="build-level">Level {formatNumber(wheel.level)}</h2><p className="wheel-effects" title={formatMultiplier(wheelMultiplier(wheel.level), { display: 'exact' })}>[{formatMultiplier(wheelMultiplier(wheel.level))} Bonus to All Eligible Slots]</p>
        {kind === 'wheel' && canAdd && <button className="add-support" disabled={disabled || state.loadout.supportWheelIds.length >= supportCapacity(state.upgrades)} onClick={() => { action({ type: 'add-wheel', wheelId: selectedWheel!.id }); setWheelId(selectedWheel!.id) }}>Add Support</button>}
        <p className="support-capacity">Active Supports: {formatNumber(state.loadout.supportWheelIds.length)} / {formatNumber(supportCapacity(state.upgrades))}</p>
        {supportIndex >= 0 && <div className="support-order"><span>Support Order: {formatNumber(supportIndex + 1)}</span><button disabled={disabled || supportIndex === 0} onClick={() => action({ type: 'reorder', wheelId: wheel.id, direction: -1 })}>Move Earlier</button><button disabled={disabled || supportIndex === state.loadout.supportWheelIds.length - 1} onClick={() => action({ type: 'reorder', wheelId: wheel.id, direction: 1 })}>Move Later</button></div>}
      </article>
    </div></div></div>
        <div className="wheel-cycle"><button onClick={() => cycle(-1)} aria-label="Previous Active Wheel">◀ Previous</button><span>{formatNumber(wheelIndex + 1)} / {formatNumber(wheels.length)}</span><button onClick={() => cycle(1)} aria-label="Next Active Wheel">Next ▶</button></div>
  </section>
}
