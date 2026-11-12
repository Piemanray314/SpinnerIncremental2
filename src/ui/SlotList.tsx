import {useCollectionState} from './collectionState'
import {useOwnershipIndex} from './ownershipContext'
import {useSlotDisplay} from './slotValueDisplay'
import {CollectionTools} from './CollectionTools'
import {orderSlots} from './collectionOrder'
import { useFormatting } from './useFormatting'
import { useUiState } from './uiSession'
import { useItemReveal } from './useItemReveal'
import { SLOT_COLORS } from '../content/slotColors'
import { maxSlotLevel, slotColor, slotDefinition } from '../game/entities'
import type { GameState, ItemType } from '../game/types'
import { ownedRatings, normalizedRatingFilters, defaultFilters, matchesSlotFilters, slotFilter, buildSlotDefaults } from './itemFilters'
import type { CollectionFilters } from './itemFilters'
import { CollectionRow } from './CollectionRow'
import type {ReactNode} from 'react'
import {useMemo,useEffect} from 'react'
import {useItemSelect} from './useItemSelect'
import {formatNumber as numberText} from '../presentation/numbers'

export function SlotList({ state, selectedId, onSelect, compact = false, availableOnly = false, notificationContext = 'Inventory', revealId, revealRequest=0, onFiltersChange, highlightRecent=notificationContext==='Inventory', buildWheel, purchases=false,filterUtility }: {
  purchases?:boolean;filterUtility?:ReactNode;onFiltersChange?:(filters:CollectionFilters)=>void; state: GameState; selectedId: string | null; onSelect: (id: string) => void; compact?: boolean; availableOnly?: boolean; notificationContext?: 'Inventory' | 'Build'; revealId?: string; revealRequest?: number; highlightRecent?:boolean; buildWheel?:{id:string;type:ItemType}
}) {
  const { formatNumber,options } = useFormatting()
  const selectItem=useItemSelect(onSelect)
  const inputs=useCollectionState(state),display=useSlotDisplay(state),index=useOwnershipIndex(state)
  const list = useItemReveal(revealId,revealRequest,notificationContext==='Inventory'?purchases:undefined)
  const [filters,setFilters]=useUiState(notificationContext==='Inventory'?'Inventory:slot':'Build:slot',remembered=>{
    const current=buildSlotDefaults(remembered??defaultFilters(availableOnly),buildWheel),target=state.slots.find(s=>s.id===revealId)
    return target&&current.revealRequest!==revealRequest?{...(matchesSlotFilters(state,target,normalizedRatingFilters(state.slots,current))?current:{...defaultFilters(),view:current.view,buildWheelId:current.buildWheelId}),revealRequest}:current
  })
  const {sort,descending,view='List',color,quality:qualityChoice,purity:purityChoice}=filters
  const setColor=(color:CollectionFilters['color'])=>setFilters(previous=>({...previous,color}))
  const qualities=useMemo(()=>ownedRatings(state.slots,'quality'),[state.slots]),purities=useMemo(()=>ownedRatings(state.slots,'purity'),[state.slots])
  const quality=qualityChoice!==null&&qualities.includes(qualityChoice)?qualityChoice:null,purity=purityChoice!==null&&purities.includes(purityChoice)?purityChoice:null
  useEffect(()=>{onFiltersChange?.({...filters,quality,purity})},[filters,quality,purity,onFiltersChange])
  const colors = useMemo(()=>[...new Set(state.slots.map(s => s.color))],[state.slots])
  const normalized=useMemo(()=>({...filters,quality,purity}),[filters,quality,purity])
  const slots = useMemo(()=>orderSlots(inputs,inputs.slots.filter(slotFilter(inputs,normalized)),{sort,descending},display.value),[inputs,normalized,sort,descending,display.value])
  const notices=state.notifications[notificationContext==='Inventory'?'inventorySlots':'buildSlots'],showNotices=state.showNotifications
  const unreadIds=useMemo(()=>new Set(showNotices?notices:[]),[showNotices,notices])
  const rows=useMemo(()=>slots.map(slot=>{
    const d=slotDefinition(slot),text=display.text(slot.id)
    return {id:slot.id,kind:'slot' as const,name:slot.name,grid:view==='Grid',isNew:unreadIds.has(slot.id),
      label:slot.name+', Level '+slot.level+', '+text,title:display.text(slot.id,undefined,{display:'exact'}),
      color:slotColor(slot),effect:d.effect,tier:slot.tier,quality:slot.quality,purity:slot.purity,
      meta:'Lv '+numberText(slot.level,options)+'/'+numberText(maxSlotLevel(slot),options),value:view==='List'?text:undefined,
      capacity:view==='List'?numberText(index.capacity(slot),options):undefined,placement:view==='List'?index.placement(slot.id):'',traits:d.traits}
  }),[slots,display,unreadIds,view,options,index])
  return <div className={'inventory-browser ' + (compact ? 'compact-browser' : '')}>
    <CollectionTools utility={filterUtility} activeWheelIds={index.positionIds} filters={{...filters,quality,purity}} setFilters={setFilters} qualities={qualities} purities={purities}><div className="color-filters"><button className={!color ? 'chosen' : ''} onClick={() => setColor(null)} aria-label="Show All Slot Colors">All</button>{colors.map(c => <button key={c} className={color === c ? 'chosen color-chip' : 'color-chip'} style={{ background: SLOT_COLORS[c] }} aria-label={'Filter Slot Color ' + c[0].toUpperCase() + c.slice(1)} aria-pressed={color === c} onClick={() => setColor(color === c ? null : c)} />)}</div></CollectionTools>
    <div ref={list} className={'item-list'+(view==='Grid'?' item-grid':'')} aria-label={compact ? 'Build slot inventory' : 'Owned slots'}>
      {slots.length === 0 && <p className="empty-list">No matching slots.</p>}
      {rows.map(row=><CollectionRow key={row.id} {...row} selected={selectedId===row.id} recent={selectedId===row.id&&highlightRecent} onSelect={selectItem} purchaseItem={purchases?index.slots.get(row.id):undefined}/>)}
    </div><div className="list-footer">{formatNumber(slots.length)} / {formatNumber(state.slots.length)} Owned Slots</div>
  </div>
}
