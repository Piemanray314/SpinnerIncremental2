import { useFormatting } from './useFormatting'
import { useState } from 'react'
import { useItemReveal } from './useItemReveal'
import { SLOT_COLORS } from '../content/slotColors'
import type { SlotColor } from '../content/slotColors'
import { decimal } from '../game/numbers'
import { maxSlotLevel, slotCapacity, slotColor, slotDefinition, slotPlacement, slotType } from '../game/entities'
import { slotValue } from '../game/trace'
import type { GameState, ItemType } from '../game/types'
import { ItemThumbnail } from './ItemThumbnail'
import { ratingMatches, ownedRatings, slotSubtype } from './itemFilters'
import type { RatingCondition, SlotSubtype } from './itemFilters'
import { ItemAttributeFilters, SubtypeFilter } from './ItemAttributeFilters'
import { unread } from '../game/notifications'
import { NewBadge } from './NewBadge'

const types: ('All Types' | ItemType)[] = ['All Types', 'Resource', 'Support', 'Modifier']
export function SlotList({ state, selectedId, onSelect, compact = false, availableOnly = false, notificationContext = 'Inventory', revealId }: {
  state: GameState; selectedId: string | null; onSelect: (id: string) => void; compact?: boolean; availableOnly?: boolean; notificationContext?: 'Inventory' | 'Build'; revealId?: string
}) {
  const { formatNumber, slotText } = useFormatting()
  const list = useItemReveal(revealId)
  const [sort, setSort] = useState<'Name' | 'Value' | 'Level'>('Name'), [descending, setDescending] = useState(false)
  const [placement, setPlacement] = useState(availableOnly && (!revealId || state.inventory.includes(revealId)) ? 'Available' : 'All Owned')
  const [type, setType] = useState<(typeof types)[number]>('All Types'), [color, setColor] = useState<SlotColor | null>(null)
  const [qualityChoice,setQuality]=useState<number|null>(null),[purityChoice,setPurity]=useState<number|null>(null)
  const [condition,setCondition]=useState<RatingCondition>('Exactly'),[subtype,setSubtype]=useState<SlotSubtype|null>(null)
  const qualities=ownedRatings(state.slots,'quality'),purities=ownedRatings(state.slots,'purity')
  const quality=qualityChoice!==null&&qualities.includes(qualityChoice)?qualityChoice:null,purity=purityChoice!==null&&purities.includes(purityChoice)?purityChoice:null
  const colors = [...new Set(state.slots.map(s => s.color))]
  const slots = state.slots.filter(s => {
    const available = state.inventory.includes(s.id)
    return (placement === 'All Owned' || (placement === 'Available' ? available : !available)) && (type === 'All Types' || slotType(s) === type) && (!color || color === s.color) && ratingMatches(s.quality,quality,condition) && ratingMatches(s.purity,purity,condition) && (subtype===null || slotSubtype(s)===subtype)
  }).sort((a, b) => {
    const result = sort === 'Name' ? a.name.localeCompare(b.name) || a.id.localeCompare(b.id, undefined, { numeric: true }) : sort === 'Value' ? decimal(slotValue(state, a.id)).cmp(slotValue(state, b.id)) : a.level - b.level
    return descending ? -result : result
  })
  return <div className={'inventory-browser ' + (compact ? 'compact-browser' : '')}>
    <div className="list-tools"><div className="list-sort">
      <button onClick={() => setSort(sort === 'Name' ? 'Value' : sort === 'Value' ? 'Level' : 'Name')}>☷ Sort: {sort}</button>
      <button aria-label="Toggle Sort Direction" onClick={() => setDescending(!descending)}>{descending ? '↓ Descending' : '↑ Ascending'}</button>
      </div><div className="list-filters"><button onClick={() => setPlacement(placement === 'All Owned' ? 'Available' : placement === 'Available' ? 'Equipped' : 'All Owned')}>▽ {placement}</button>
      <button onClick={() => {setType(types[(types.indexOf(type) + 1) % types.length]);setSubtype(null)}}>{type}</button>
      <SubtypeFilter type={type} value={subtype} change={setSubtype} /><ItemAttributeFilters quality={quality} purity={purity} qualities={qualities} purities={purities} condition={condition} setCondition={setCondition} setQuality={setQuality} setPurity={setPurity} />
      </div><div className="color-filters"><button className={!color ? 'chosen' : ''} onClick={() => setColor(null)} aria-label="Show All Slot Colors">All</button>{colors.map(c => <button key={c} className={color === c ? 'chosen color-chip' : 'color-chip'} style={{ background: SLOT_COLORS[c] }} aria-label={'Filter Slot Color ' + c[0].toUpperCase() + c.slice(1)} aria-pressed={color === c} onClick={() => setColor(color === c ? null : c)} />)}</div>
    </div>
    <div ref={list} className="item-list" aria-label={compact ? 'Build slot inventory' : 'Owned slots'}>
      {slots.length === 0 && <p className="empty-list">No matching slots.</p>}
      {slots.map(slot => {
        const d = slotDefinition(slot)
        return <button key={slot.id} data-testid={'slot-row-' + slot.id} className={'item-row slot-row ' + (selectedId === slot.id ? 'selected' : '')} aria-description={unread(state, notificationContext === 'Inventory' ? 'inventorySlots' : 'buildSlots', slot.id) ? 'New Item' : undefined} onClick={() => onSelect(slot.id)} aria-pressed={selectedId === slot.id} aria-label={slot.name + ', Level ' + slot.level + ', ' + slotText(state, slot.id)} title={slotText(state, slot.id, undefined, { display: 'exact' })}>
          <NewBadge visible={unread(state, notificationContext === 'Inventory' ? 'inventorySlots' : 'buildSlots', slot.id)} />
          <ItemThumbnail color={slotColor(slot)} tier={slot.tier} quality={slot.quality} purity={slot.purity} />
          <span className="item-summary"><strong>{slot.name}</strong><span className="item-meta">Lv {formatNumber(slot.level)}/{formatNumber(maxSlotLevel(slot))}</span></span>
          <span className="item-value"><b>{slotText(state, slot.id)}</b><small>{formatNumber(slotCapacity(slot))} Capacity</small></span>
          <span className="item-bottom"><small>{slotPlacement(state, slot.id)}</small><span className="item-traits">{d.traits.map(t => <span key={t} className="attribute">{t}</span>)}</span></span>
        </button>
      })}
    </div><div className="list-footer">{formatNumber(slots.length)} / {formatNumber(state.slots.length)} Owned Slots</div>
  </div>
}
