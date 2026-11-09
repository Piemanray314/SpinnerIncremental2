import {useSlotDisplay} from './slotValueDisplay'
import {CollectionTools} from './CollectionTools'
import {orderSlots} from './collectionOrder'
import { useFormatting } from './useFormatting'
import { useUiState } from './uiSession'
import { useItemReveal } from './useItemReveal'
import { SLOT_COLORS } from '../content/slotColors'
import { activeWheels, maxSlotLevel, slotCapacity, slotColor, slotDefinition, slotPlacement } from '../game/entities'
import type { GameState, ItemType } from '../game/types'
import { ownedRatings, normalizedRatingFilters, defaultFilters, matchesSlotFilters, buildSlotDefaults } from './itemFilters'
import type { CollectionFilters } from './itemFilters'
import { unread } from '../game/notifications'
import { CollectionRow } from './CollectionRow'
import {useMemo,useEffect} from 'react'
import {useItemSelect} from './useItemSelect'
import {formatNumber as numberText} from '../presentation/numbers'

export function SlotList({ state, selectedId, onSelect, compact = false, availableOnly = false, notificationContext = 'Inventory', revealId, revealRequest=0, onFiltersChange, highlightRecent=notificationContext==='Inventory', buildWheel }: {
  onFiltersChange?:(filters:CollectionFilters)=>void; state: GameState; selectedId: string | null; onSelect: (id: string) => void; compact?: boolean; availableOnly?: boolean; notificationContext?: 'Inventory' | 'Build'; revealId?: string; revealRequest?: number; highlightRecent?:boolean; buildWheel?:{id:string;type:ItemType}
}) {
  const { formatNumber,options } = useFormatting()
  const selectItem=useItemSelect(onSelect)
  const display=useSlotDisplay(state)
  const list = useItemReveal(revealId)
  const [filters,setFilters]=useUiState(notificationContext==='Inventory'?'Inventory:slot':'Build:slot',remembered=>{
    const current=buildSlotDefaults(remembered??defaultFilters(availableOnly),buildWheel),target=state.slots.find(s=>s.id===revealId)
    return target&&current.revealRequest!==revealRequest?{...(matchesSlotFilters(state,target,normalizedRatingFilters(state.slots,current))?current:{...defaultFilters(),view:current.view,buildWheelId:current.buildWheelId}),revealRequest}:current
  })
  const {sort,descending,view='List',color,quality:qualityChoice,purity:purityChoice}=filters
  const setColor=(color:CollectionFilters['color'])=>setFilters(previous=>({...previous,color}))
  const qualities=ownedRatings(state.slots,'quality'),purities=ownedRatings(state.slots,'purity')
  const quality=qualityChoice!==null&&qualities.includes(qualityChoice)?qualityChoice:null,purity=purityChoice!==null&&purities.includes(purityChoice)?purityChoice:null
  useEffect(()=>{onFiltersChange?.({...filters,quality,purity})},[filters,quality,purity,onFiltersChange])
  const colors = [...new Set(state.slots.map(s => s.color))]
  const slots = useMemo(()=>orderSlots(state,state.slots.filter(slot=>matchesSlotFilters(state,slot,{...filters,quality,purity})),{sort,descending},display.value),[state,filters,quality,purity,sort,descending,display])
  const rows=useMemo(()=>slots.map(slot=>{
    const d=slotDefinition(slot),text=display.text(slot.id)
    return {id:slot.id,kind:'slot' as const,name:slot.name,grid:view==='Grid',isNew:unread(state,notificationContext==='Inventory'?'inventorySlots':'buildSlots',slot.id),
      label:slot.name+', Level '+slot.level+', '+text,title:display.text(slot.id,undefined,{display:'exact'}),
      color:slotColor(slot),effect:d.effect,tier:slot.tier,quality:slot.quality,purity:slot.purity,
      meta:'Lv '+numberText(slot.level,options)+'/'+numberText(maxSlotLevel(slot),options),value:view==='List'?text:undefined,
      capacity:view==='List'?numberText(slotCapacity(slot),options):undefined,placement:view==='List'?slotPlacement(state,slot.id):'',traits:d.traits.join('\n')}
  }),[slots,display,state,notificationContext,view,options])
  return <div className={'inventory-browser ' + (compact ? 'compact-browser' : '')}>
    <CollectionTools activeWheelIds={activeWheels(state).map(w=>w.id)} filters={{...filters,quality,purity}} setFilters={setFilters} qualities={qualities} purities={purities}><div className="color-filters"><button className={!color ? 'chosen' : ''} onClick={() => setColor(null)} aria-label="Show All Slot Colors">All</button>{colors.map(c => <button key={c} className={color === c ? 'chosen color-chip' : 'color-chip'} style={{ background: SLOT_COLORS[c] }} aria-label={'Filter Slot Color ' + c[0].toUpperCase() + c.slice(1)} aria-pressed={color === c} onClick={() => setColor(color === c ? null : c)} />)}</div></CollectionTools>
    <div ref={list} className={'item-list'+(view==='Grid'?' item-grid':'')} aria-label={compact ? 'Build slot inventory' : 'Owned slots'}>
      {slots.length === 0 && <p className="empty-list">No matching slots.</p>}
      {rows.map(row=><CollectionRow key={row.id} {...row} selected={selectedId===row.id} recent={selectedId===row.id&&highlightRecent} onSelect={selectItem}/>)}
    </div><div className="list-footer">{formatNumber(slots.length)} / {formatNumber(state.slots.length)} Owned Slots</div>
  </div>
}
