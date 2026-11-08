import {CollectionTools} from './CollectionTools'
import {orderWheels} from './collectionOrder'
import { secondSupportId } from '../game/guide'
import { GuideBadge } from './GuideBadge'
import { useFormatting } from './useFormatting'
import { useUiState } from './uiSession'
import { useItemReveal } from './useItemReveal'
import { activeWheels, usedCapacity, wheelCapacity, wheelDefinition } from '../game/entities'
import type { GameState } from '../game/types'
import { ItemThumbnail } from './ItemThumbnail'
import { ownedRatings, normalizedRatingFilters, defaultFilters, matchesWheelFilters } from './itemFilters'
import { unread } from '../game/notifications'
import { NewBadge } from './NewBadge'

export function WheelList({ state, selectedId, onSelect, compact = false, notificationContext = 'Inventory', revealId, revealRequest=0, highlightRecent=notificationContext==='Inventory' }: { state: GameState; selectedId: string | null; onSelect: (id: string) => void; compact?: boolean; notificationContext?: 'Inventory' | 'Build'; revealId?: string; revealRequest?:number; highlightRecent?:boolean }) {
  const { formatNumber } = useFormatting()
  const list = useItemReveal(revealId)
  const [filters,setFilters]=useUiState(notificationContext==='Inventory'?'Inventory:wheel':'Build:wheel',remembered=>{
    const current=remembered??defaultFilters(),target=state.wheels.find(w=>w.id===revealId)
    return target&&current.revealRequest!==revealRequest?{...(matchesWheelFilters(state,target,normalizedRatingFilters(state.wheels,current))?current:{...defaultFilters(),view:current.view}),revealRequest}:current
  })
  const {sort,descending,view='List',quality:qualityChoice,purity:purityChoice}=filters
  const qualities=ownedRatings(state.wheels,'quality'),purities=ownedRatings(state.wheels,'purity')
  const quality=qualityChoice!==null&&qualities.includes(qualityChoice)?qualityChoice:null,purity=purityChoice!==null&&purities.includes(purityChoice)?purityChoice:null
  const active = new Set(activeWheels(state).map(w => w.id))
  const wheels = orderWheels(state,state.wheels.filter(w=>matchesWheelFilters(state,w,{...filters,quality,purity})),{sort,descending})
  return <div className={'inventory-browser ' + (compact ? 'compact-browser' : '')}>
    <CollectionTools filters={{...filters,quality,purity}} setFilters={setFilters} qualities={qualities} purities={purities} wheels></CollectionTools>
    <div ref={list} className={'item-list'+(view==='Grid'?' item-grid':'')} aria-label={compact ? 'Build wheel inventory' : 'Owned wheels'}>
      {!wheels.length && <p className="empty-list">No matching wheels.</p>}
      {wheels.map(w => {
        const d = wheelDefinition(w)
        return <button key={w.id} data-testid={'wheel-row-' + w.id} className={'item-row wheel-row ' + (w.id === selectedId ? 'selected'+(highlightRecent?' last-selected':'') : '')} aria-description={unread(state, notificationContext === 'Inventory' ? 'inventoryWheels' : 'buildWheels', w.id) ? 'New Item' : undefined} onClick={() => onSelect(w.id)} aria-pressed={w.id === selectedId} aria-label={w.name+', Level '+w.level+', Capacity '+usedCapacity(state,w)+'/'+wheelCapacity(w)} title={w.name}>
          <NewBadge visible={unread(state, notificationContext === 'Inventory' ? 'inventoryWheels' : 'buildWheels', w.id)} />
          {notificationContext==='Build'&&d.roles.includes('support')&&!active.has(w.id)&&(state.guide.step!==7||w.id===secondSupportId)&&<GuideBadge state={state} target="build:choose-support" />}
          <ItemThumbnail color={d.color} quality={w.quality} purity={w.purity} wheel />
          {view==='List'&&<>
          <span className="item-summary"><strong>{w.name}</strong><span className="wheel-row-stats item-meta"><span>Lv {formatNumber(w.level)}</span><span>{formatNumber(w.slots.filter(Boolean).length)}/{formatNumber(d.maxSlots)} Slots</span></span></span>
          <span className="item-bottom"><small>{active.has(w.id) ? 'Active Wheel' : 'Not Active'} / Capacity {formatNumber(usedCapacity(state, w))}/{formatNumber(wheelCapacity(w))}</small><span className="item-traits"><span className="attribute">{d.type}</span></span></span>
          </>}
        </button>
      })}
    </div><div className="list-footer">{formatNumber(wheels.length)} / {formatNumber(state.wheels.length)} Owned Wheels</div>
  </div>
}
