import { useFormatting } from './useFormatting'
import { useState } from 'react'
import { SLOT_COLORS } from '../content/slotColors'
import type { SlotColor } from '../content/slotColors'
import { decimal } from '../game/numbers'
import { maxSlotLevel, slotColor, slotDefinition, slotPlacement, slotType } from '../game/entities'
import { slotValue } from '../game/trace'
import type { GameState, ItemType } from '../game/types'
import { ItemIcon } from './ItemIcon'
import { unread } from '../game/notifications'
import { NewBadge } from './NewBadge'

const types: ('All Types' | ItemType)[] = ['All Types', 'Resource', 'Support', 'Modifier']
export function SlotList({ state, selectedId, onSelect, compact = false, availableOnly = false, notificationContext = 'Inventory' }: {
  state: GameState; selectedId: string | null; onSelect: (id: string) => void; compact?: boolean; availableOnly?: boolean; notificationContext?: 'Inventory' | 'Build'
}) {
  const { formatNumber, slotText } = useFormatting()
  const [sort, setSort] = useState<'Name' | 'Value' | 'Level'>('Name'), [descending, setDescending] = useState(false)
  const [placement, setPlacement] = useState(availableOnly ? 'Available' : 'All Owned')
  const [type, setType] = useState<(typeof types)[number]>('All Types'), [color, setColor] = useState<SlotColor | null>(null)
  const colors = [...new Set(state.slots.map(s => s.color))]
  const slots = state.slots.filter(s => {
    const available = state.inventory.includes(s.id)
    return (placement === 'All Owned' || (placement === 'Available' ? available : !available)) && (type === 'All Types' || slotType(s) === type) && (!color || color === s.color)
  }).sort((a, b) => {
    const result = sort === 'Name' ? a.name.localeCompare(b.name) || a.id.localeCompare(b.id, undefined, { numeric: true }) : sort === 'Value' ? decimal(slotValue(state, a.id)).cmp(slotValue(state, b.id)) : a.level - b.level
    return descending ? -result : result
  })
  return <div className={'inventory-browser ' + (compact ? 'compact-browser' : '')}>
    <div className="list-tools">
      <button onClick={() => setSort(sort === 'Name' ? 'Value' : sort === 'Value' ? 'Level' : 'Name')}>☷ Sort: {sort}</button>
      <button aria-label="Toggle Sort Direction" onClick={() => setDescending(!descending)}>{descending ? '↓ Descending' : '↑ Ascending'}</button>
      <button onClick={() => setPlacement(placement === 'All Owned' ? 'Available' : placement === 'Available' ? 'Equipped' : 'All Owned')}>▽ {placement}</button>
      <button onClick={() => setType(types[(types.indexOf(type) + 1) % types.length])}>{type}</button>
      <div className="color-filters"><button className={!color ? 'chosen' : ''} onClick={() => setColor(null)} aria-label="Show All Slot Colors">All</button>{colors.map(c => <button key={c} className={color === c ? 'chosen color-chip' : 'color-chip'} style={{ background: SLOT_COLORS[c] }} aria-label={'Filter Slot Color ' + c[0].toUpperCase() + c.slice(1)} aria-pressed={color === c} onClick={() => setColor(color === c ? null : c)} />)}</div>
    </div>
    <div className="item-list" aria-label={compact ? 'Build slot inventory' : 'Owned slots'}>
      {slots.length === 0 && <p className="empty-list">No matching slots.</p>}
      {slots.map(slot => {
        const d = slotDefinition(slot)
        return <button key={slot.id} data-testid={'slot-row-' + slot.id} className={'item-row slot-row ' + (selectedId === slot.id ? 'selected' : '')} aria-description={unread(state, notificationContext === 'Inventory' ? 'inventorySlots' : 'buildSlots', slot.id) ? 'New Item' : undefined} onClick={() => onSelect(slot.id)} aria-pressed={selectedId === slot.id} aria-label={slot.name + ', Level ' + slot.level + ', ' + slotText(state, slot.id)} title={slotText(state, slot.id, undefined, { display: 'exact' })}>
          <NewBadge visible={unread(state, notificationContext === 'Inventory' ? 'inventorySlots' : 'buildSlots', slot.id)} />
          {!compact && <span className="item-thumbnail"><ItemIcon color={slotColor(slot)} /><span>T{formatNumber(slot.tier)}</span></span>}
          <span className="item-summary"><strong>{slot.name}</strong><span className="item-meta">Lv {formatNumber(slot.level)}/{formatNumber(maxSlotLevel(slot))}</span></span>
          <span className="item-value"><b>{slotText(state, slot.id)}</b><small>{formatNumber(d.capacityCost)} Capacity</small></span>
          <span className="item-bottom"><small>{slotPlacement(state, slot.id)}</small><span className="item-traits">{d.traits.map(t => <span key={t} className="attribute">{t}</span>)}</span></span>
        </button>
      })}
    </div><div className="list-footer">{formatNumber(slots.length)} / {formatNumber(state.slots.length)} Owned Slots</div>
  </div>
}
