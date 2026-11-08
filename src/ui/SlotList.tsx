import {useSlotDisplay} from './slotValueDisplay'
import {CollectionTools} from './CollectionTools'
import {orderSlots} from './collectionOrder'
import { useFormatting } from './useFormatting'
import { useUiState } from './uiSession'
import { useItemReveal } from './useItemReveal'
import { SLOT_COLORS } from '../content/slotColors'
import { maxSlotLevel, slotCapacity, slotColor, slotDefinition, slotPlacement } from '../game/entities'
import type { GameState, ItemType } from '../game/types'
import { ItemThumbnail } from './ItemThumbnail'
import { ownedRatings, normalizedRatingFilters, defaultFilters, matchesSlotFilters, buildSlotDefaults } from './itemFilters'
import type { CollectionFilters } from './itemFilters'
import { unread } from '../game/notifications'
import { NewBadge } from './NewBadge'

export function SlotList({ state, selectedId, onSelect, compact = false, availableOnly = false, notificationContext = 'Inventory', revealId, revealRequest=0, highlightRecent=notificationContext==='Inventory', buildWheel }: {
  state: GameState; selectedId: string | null; onSelect: (id: string) => void; compact?: boolean; availableOnly?: boolean; notificationContext?: 'Inventory' | 'Build'; revealId?: string; revealRequest?: number; highlightRecent?:boolean; buildWheel?:{id:string;type:ItemType}
}) {
  const { formatNumber } = useFormatting()
  const display=useSlotDisplay(state)
  const slotText=(_state:GameState,id:string,_wheel?:string,options={})=>display.text(id,_wheel,options)
  const list = useItemReveal(revealId)
  const [filters,setFilters]=useUiState(notificationContext==='Inventory'?'Inventory:slot':'Build:slot',remembered=>{
    const current=buildSlotDefaults(remembered??defaultFilters(availableOnly),buildWheel),target=state.slots.find(s=>s.id===revealId)
    return target&&current.revealRequest!==revealRequest?{...(matchesSlotFilters(state,target,normalizedRatingFilters(state.slots,current))?current:{...defaultFilters(),view:current.view,buildWheelId:current.buildWheelId}),revealRequest}:current
  })
  const {sort,descending,view='List',color,quality:qualityChoice,purity:purityChoice}=filters
  const setColor=(color:CollectionFilters['color'])=>setFilters(previous=>({...previous,color}))
  const qualities=ownedRatings(state.slots,'quality'),purities=ownedRatings(state.slots,'purity')
  const quality=qualityChoice!==null&&qualities.includes(qualityChoice)?qualityChoice:null,purity=purityChoice!==null&&purities.includes(purityChoice)?purityChoice:null
  const colors = [...new Set(state.slots.map(s => s.color))]
  const slots = orderSlots(state,state.slots.filter(slot=>matchesSlotFilters(state,slot,{...filters,quality,purity})),{sort,descending},display.value)
  return <div className={'inventory-browser ' + (compact ? 'compact-browser' : '')}>
    <CollectionTools filters={{...filters,quality,purity}} setFilters={setFilters} qualities={qualities} purities={purities}><div className="color-filters"><button className={!color ? 'chosen' : ''} onClick={() => setColor(null)} aria-label="Show All Slot Colors">All</button>{colors.map(c => <button key={c} className={color === c ? 'chosen color-chip' : 'color-chip'} style={{ background: SLOT_COLORS[c] }} aria-label={'Filter Slot Color ' + c[0].toUpperCase() + c.slice(1)} aria-pressed={color === c} onClick={() => setColor(color === c ? null : c)} />)}</div></CollectionTools>
    <div ref={list} className={'item-list'+(view==='Grid'?' item-grid':'')} aria-label={compact ? 'Build slot inventory' : 'Owned slots'}>
      {slots.length === 0 && <p className="empty-list">No matching slots.</p>}
      {slots.map(slot => {
        const d = slotDefinition(slot)
        return <button key={slot.id} data-testid={'slot-row-' + slot.id} className={'item-row slot-row ' + (selectedId === slot.id ? 'selected'+(highlightRecent?' last-selected':'') : '')} aria-description={unread(state, notificationContext === 'Inventory' ? 'inventorySlots' : 'buildSlots', slot.id) ? 'New Item' : undefined} onClick={() => onSelect(slot.id)} aria-pressed={selectedId === slot.id} aria-label={slot.name + ', Level ' + slot.level + ', ' + slotText(state, slot.id)} title={slotText(state, slot.id, undefined, { display: 'exact' })}>
          <NewBadge visible={unread(state, notificationContext === 'Inventory' ? 'inventorySlots' : 'buildSlots', slot.id)} />
          <ItemThumbnail color={slotColor(slot)} effect={d.effect} tier={slot.tier} quality={slot.quality} purity={slot.purity} />
          {view==='List'&&<>
          <span className="item-summary"><strong>{slot.name}</strong><span className="item-meta">Lv {formatNumber(slot.level)}/{formatNumber(maxSlotLevel(slot))}</span></span>
          <span className="item-value"><b>{slotText(state, slot.id)}</b><small>{formatNumber(slotCapacity(slot))} Capacity</small></span>
          <span className="item-bottom"><small>{slotPlacement(state, slot.id)}</small><span className="item-traits">{d.traits.map(t => <span key={t} className="attribute">{t}</span>)}</span></span>
          </>}
        </button>
      })}
    </div><div className="list-footer">{formatNumber(slots.length)} / {formatNumber(state.slots.length)} Owned Slots</div>
  </div>
}
