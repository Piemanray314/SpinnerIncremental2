import { assertNever } from '../game/errors'
import { useFormatting } from './useFormatting'
import { useUiState } from './uiSession'
import { useItemReveal } from './useItemReveal'
import { SLOT_COLORS } from '../content/slotColors'
import { decimal } from '../game/numbers'
import { maxSlotLevel, slotCapacity, slotColor, slotDefinition, slotPlacement } from '../game/entities'
import { slotValue } from '../game/trace'
import type { GameState, ItemType } from '../game/types'
import { ItemIcon } from './ItemIcon'
import { ItemThumbnail } from './ItemThumbnail'
import { ownedRatings, normalizedRatingFilters, defaultFilters, matchesSlotFilters, nextCollectionSort, buildSlotDefaults } from './itemFilters'
import type { CollectionFilters } from './itemFilters'
import { ItemAttributeFilters, SubtypeFilter } from './ItemAttributeFilters'
import { unread } from '../game/notifications'
import { NewBadge } from './NewBadge'

const types: ('All Types' | ItemType)[] = ['All Types', 'Resource', 'Support', 'Modifier']
export function SlotList({ state, selectedId, onSelect, compact = false, availableOnly = false, notificationContext = 'Inventory', revealId, revealRequest=0, highlightRecent=notificationContext==='Inventory', buildWheel }: {
  state: GameState; selectedId: string | null; onSelect: (id: string) => void; compact?: boolean; availableOnly?: boolean; notificationContext?: 'Inventory' | 'Build'; revealId?: string; revealRequest?: number; highlightRecent?:boolean; buildWheel?:{id:string;type:ItemType}
}) {
  const { formatNumber, slotText } = useFormatting()
  const list = useItemReveal(revealId)
  const [filters,setFilters]=useUiState(notificationContext==='Inventory'?'Inventory:slot':'Build:slot',remembered=>{
    const current=buildSlotDefaults(remembered??defaultFilters(availableOnly),buildWheel),target=state.slots.find(s=>s.id===revealId)
    return target&&current.revealRequest!==revealRequest?{...(matchesSlotFilters(state,target,normalizedRatingFilters(state.slots,current))?current:{...defaultFilters(),view:current.view,buildWheelId:current.buildWheelId}),revealRequest}:current
  })
  const {sort,descending,view='List',placement,type,color,quality:qualityChoice,purity:purityChoice,condition,subtype}=filters
  const change=<K extends keyof CollectionFilters>(key:K)=>(value:CollectionFilters[K])=>setFilters(previous=>({...previous,[key]:value}))
  const setDescending=change('descending'),setPlacement=change('placement'),setType=change('type'),setColor=change('color'),setQuality=change('quality'),setPurity=change('purity'),setCondition=change('condition'),setSubtype=change('subtype')
  const qualities=ownedRatings(state.slots,'quality'),purities=ownedRatings(state.slots,'purity')
  const quality=qualityChoice!==null&&qualities.includes(qualityChoice)?qualityChoice:null,purity=purityChoice!==null&&purities.includes(purityChoice)?purityChoice:null
  const colors = [...new Set(state.slots.map(s => s.color))]
  const slots = state.slots.filter(slot=>matchesSlotFilters(state,slot,{...filters,quality,purity})).sort((a, b) => {
    let result:number
    switch(sort){
      case 'Name':result=a.name.localeCompare(b.name);break
      case 'Value':result=decimal(slotValue(state,a.id)).cmp(slotValue(state,b.id));break
      case 'Capacity':result=slotCapacity(a)-slotCapacity(b);break
      case 'Level':result=a.level-b.level;break
      case 'Recent':result=state.slots.indexOf(a)-state.slots.indexOf(b);break
      default:return assertNever(sort,'Collection sort')
    }
    result ||= state.slots.indexOf(a)-state.slots.indexOf(b)
    return descending ? -result : result
  })
  return <div className={'inventory-browser ' + (compact ? 'compact-browser' : '')}>
    <div className="list-tools"><div className="list-sort">
      <button onClick={() => setFilters(previous=>nextCollectionSort(previous))}>☷ Sort: {sort}</button>
      <button aria-label="Toggle Sort Direction" onClick={() => setDescending(!descending)}>{descending ? '↓ Descending' : '↑ Ascending'}</button>
      <button aria-label="Toggle Item View" aria-pressed={view==='Grid'} onClick={()=>change('view')(view==='List'?'Grid':'List')}>{view} View</button>
      </div><div className="list-filters"><button onClick={() => setPlacement(placement === 'All Owned' ? 'Available' : placement === 'Available' ? 'Equipped' : 'All Owned')}>▽ {placement}</button>
      <button onClick={() => {setType(types[(types.indexOf(type) + 1) % types.length]);setSubtype(null)}}>{type}</button>
      <SubtypeFilter type={type} value={subtype} change={setSubtype} /><ItemAttributeFilters quality={quality} purity={purity} qualities={qualities} purities={purities} condition={condition} setCondition={setCondition} setQuality={setQuality} setPurity={setPurity} />
      </div><div className="color-filters"><button className={!color ? 'chosen' : ''} onClick={() => setColor(null)} aria-label="Show All Slot Colors">All</button>{colors.map(c => <button key={c} className={color === c ? 'chosen color-chip' : 'color-chip'} style={{ background: SLOT_COLORS[c] }} aria-label={'Filter Slot Color ' + c[0].toUpperCase() + c.slice(1)} aria-pressed={color === c} onClick={() => setColor(color === c ? null : c)} />)}</div>
    </div>
    <div ref={list} className={'item-list'+(view==='Grid'?' item-grid':'')} aria-label={compact ? 'Build slot inventory' : 'Owned slots'}>
      {slots.length === 0 && <p className="empty-list">No matching slots.</p>}
      {slots.map(slot => {
        const d = slotDefinition(slot)
        return <button key={slot.id} data-testid={'slot-row-' + slot.id} className={'item-row slot-row ' + (selectedId === slot.id ? 'selected'+(highlightRecent?' last-selected':'') : '')} aria-description={unread(state, notificationContext === 'Inventory' ? 'inventorySlots' : 'buildSlots', slot.id) ? 'New Item' : undefined} onClick={() => onSelect(slot.id)} aria-pressed={selectedId === slot.id} aria-label={slot.name + ', Level ' + slot.level + ', ' + slotText(state, slot.id)} title={slotText(state, slot.id, undefined, { display: 'exact' })}>
          <NewBadge visible={unread(state, notificationContext === 'Inventory' ? 'inventorySlots' : 'buildSlots', slot.id)} />
          {view==='Grid'?<ItemIcon color={slotColor(slot)} />:<><ItemThumbnail color={slotColor(slot)} tier={slot.tier} quality={slot.quality} purity={slot.purity} />
          <span className="item-summary"><strong>{slot.name}</strong><span className="item-meta">Lv {formatNumber(slot.level)}/{formatNumber(maxSlotLevel(slot))}</span></span>
          <span className="item-value"><b>{slotText(state, slot.id)}</b><small>{formatNumber(slotCapacity(slot))} Capacity</small></span>
          <span className="item-bottom"><small>{slotPlacement(state, slot.id)}</small><span className="item-traits">{d.traits.map(t => <span key={t} className="attribute">{t}</span>)}</span></span>
          </>}
        </button>
      })}
    </div><div className="list-footer">{formatNumber(slots.length)} / {formatNumber(state.slots.length)} Owned Slots</div>
  </div>
}
