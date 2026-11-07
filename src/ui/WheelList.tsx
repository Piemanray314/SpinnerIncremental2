import { secondSupportId } from '../game/guide'
import { GuideBadge } from './GuideBadge'
import { useFormatting } from './useFormatting'
import { useState } from 'react'
import { useItemReveal } from './useItemReveal'
import { activeWheels, usedCapacity, wheelCapacity, wheelDefinition } from '../game/entities'
import type { GameState, ItemType } from '../game/types'
import { ItemThumbnail } from './ItemThumbnail'
import { ratingMatches, ownedRatings, wheelHasSubtype } from './itemFilters'
import type { RatingCondition, SlotSubtype } from './itemFilters'
import { ItemAttributeFilters, SubtypeFilter } from './ItemAttributeFilters'
import { unread } from '../game/notifications'
import { NewBadge } from './NewBadge'

const types: ('All Types' | ItemType)[] = ['All Types', 'Resource', 'Support', 'Modifier']
export function WheelList({ state, selectedId, onSelect, compact = false, notificationContext = 'Inventory', revealId }: { state: GameState; selectedId: string | null; onSelect: (id: string) => void; compact?: boolean; notificationContext?: 'Inventory' | 'Build'; revealId?: string }) {
  const { formatNumber } = useFormatting()
  const list = useItemReveal(revealId)
  const [type, setType] = useState<(typeof types)[number]>('All Types'), [placement, setPlacement] = useState('All Owned')
  const [sort, setSort] = useState<'Name' | 'Capacity' | 'Level'>('Name'), [descending, setDescending] = useState(false)
  const [qualityChoice,setQuality]=useState<number|null>(null),[purityChoice,setPurity]=useState<number|null>(null)
  const [condition,setCondition]=useState<RatingCondition>('Exactly'),[subtype,setSubtype]=useState<SlotSubtype|null>(null)
  const qualities=ownedRatings(state.wheels,'quality'),purities=ownedRatings(state.wheels,'purity')
  const quality=qualityChoice!==null&&qualities.includes(qualityChoice)?qualityChoice:null,purity=purityChoice!==null&&purities.includes(purityChoice)?purityChoice:null
  const active = new Set(activeWheels(state).map(w => w.id))
  const wheels = state.wheels.filter(w => (type === 'All Types' || wheelDefinition(w).type === type) && ratingMatches(w.quality,quality,condition) && ratingMatches(w.purity,purity,condition) && (subtype===null || wheelHasSubtype(state,w,subtype)) && (placement === 'All Owned' || (placement === 'Available' ? !active.has(w.id) : active.has(w.id)))).sort((a, b) => {
    const comparison = sort === 'Name' ? a.name.localeCompare(b.name) : sort === 'Level' ? a.level - b.level : wheelCapacity(a) - wheelCapacity(b)
    return descending ? -comparison : comparison
  })
  return <div className={'inventory-browser ' + (compact ? 'compact-browser' : '')}>
    <div className="list-tools"><div className="list-sort"><button onClick={() => setSort(sort === 'Name' ? 'Capacity' : sort === 'Capacity' ? 'Level' : 'Name')}>☷ Sort: {sort}</button><button aria-label="Toggle Sort Direction" onClick={() => setDescending(!descending)}>{descending ? '↓ Descending' : '↑ Ascending'}</button></div><div className="list-filters"><button onClick={() => setPlacement(placement === 'All Owned' ? 'Available' : placement === 'Available' ? 'Equipped' : 'All Owned')}>▽ {placement}</button><button onClick={() => {setType(types[(types.indexOf(type) + 1) % types.length]);setSubtype(null)}}>{type}</button><SubtypeFilter type={type} value={subtype} change={setSubtype} /><ItemAttributeFilters quality={quality} purity={purity} qualities={qualities} purities={purities} condition={condition} setCondition={setCondition} setQuality={setQuality} setPurity={setPurity} /></div></div>
    <div ref={list} className="item-list" aria-label={compact ? 'Build wheel inventory' : 'Owned wheels'}>
      {!wheels.length && <p className="empty-list">No matching wheels.</p>}
      {wheels.map(w => {
        const d = wheelDefinition(w)
        return <button key={w.id} data-testid={'wheel-row-' + w.id} className={'item-row wheel-row ' + (w.id === selectedId ? 'selected' : '')} aria-description={unread(state, notificationContext === 'Inventory' ? 'inventoryWheels' : 'buildWheels', w.id) ? 'New Item' : undefined} onClick={() => onSelect(w.id)} aria-pressed={w.id === selectedId}>
          <NewBadge visible={unread(state, notificationContext === 'Inventory' ? 'inventoryWheels' : 'buildWheels', w.id)} />
          {notificationContext==='Build'&&d.roles.includes('support')&&!active.has(w.id)&&(state.guide.step!==7||w.id===secondSupportId)&&<GuideBadge state={state} target="build:choose-support" />}
          <ItemThumbnail color={d.color} quality={w.quality} purity={w.purity} wheel />
          <span className="item-summary"><strong>{w.name}</strong><span className="wheel-row-stats"><span>Level {formatNumber(w.level)}</span><span>{formatNumber(w.slots.filter(Boolean).length)}/{formatNumber(d.maxSlots)} Slots</span></span></span>
          <span className="item-bottom"><small>{active.has(w.id) ? 'Active Wheel' : 'Not Active'} / Capacity {formatNumber(usedCapacity(state, w))}/{formatNumber(wheelCapacity(w))}</small><span className="item-traits"><span className="attribute">{d.type}</span></span></span>
        </button>
      })}
    </div><div className="list-footer">{formatNumber(wheels.length)} / {formatNumber(state.wheels.length)} Owned Wheels</div>
  </div>
}
