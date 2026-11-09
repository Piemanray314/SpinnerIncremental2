import {CollectionTools} from './CollectionTools'
import {orderWheels} from './collectionOrder'
import { secondSupportId } from '../game/guide'
import {guideHint,guideNewNotice} from '../game/guideHints'
import { useFormatting } from './useFormatting'
import { useUiState } from './uiSession'
import { useItemReveal } from './useItemReveal'
import { activeWheels, usedCapacity, wheelCapacity, wheelDefinition } from '../game/entities'
import type { GameState } from '../game/types'
import { ownedRatings, normalizedRatingFilters, defaultFilters, matchesWheelFilters } from './itemFilters'
import { unread } from '../game/notifications'
import { CollectionRow } from './CollectionRow'
import {useMemo} from 'react'
import {useItemSelect} from './useItemSelect'
import {formatNumber as numberText} from '../presentation/numbers'

export function WheelList({ state, selectedId, onSelect, compact = false, notificationContext = 'Inventory', revealId, revealRequest=0, highlightRecent=notificationContext==='Inventory' }: { state: GameState; selectedId: string | null; onSelect: (id: string) => void; compact?: boolean; notificationContext?: 'Inventory' | 'Build'; revealId?: string; revealRequest?:number; highlightRecent?:boolean }) {
  const { formatNumber,options } = useFormatting()
  const selectItem=useItemSelect(onSelect)
  const list = useItemReveal(revealId)
  const [filters,setFilters]=useUiState(notificationContext==='Inventory'?'Inventory:wheel':'Build:wheel',remembered=>{
    const current=remembered??defaultFilters(),target=state.wheels.find(w=>w.id===revealId)
    return target&&current.revealRequest!==revealRequest?{...(matchesWheelFilters(state,target,normalizedRatingFilters(state.wheels,current))?current:{...defaultFilters(),view:current.view}),revealRequest}:current
  })
  const {sort,descending,view='List',quality:qualityChoice,purity:purityChoice}=filters
  const qualities=ownedRatings(state.wheels,'quality'),purities=ownedRatings(state.wheels,'purity')
  const quality=qualityChoice!==null&&qualities.includes(qualityChoice)?qualityChoice:null,purity=purityChoice!==null&&purities.includes(purityChoice)?purityChoice:null
  const wheels = useMemo(()=>orderWheels(state,state.wheels.filter(w=>matchesWheelFilters(state,w,{...filters,quality,purity})),{sort,descending}),[state,filters,quality,purity,sort,descending])
  const rows=useMemo(()=>{
    const active=new Set(activeWheels(state).map(w=>w.id))
    return wheels.map(w=>{
      const d=wheelDefinition(w),used=usedCapacity(state,w),capacity=wheelCapacity(w)
      const guide=notificationContext==='Build'&&d.roles.includes('support')&&!active.has(w.id)&&(state.guide.step!==7||w.id===secondSupportId)
      return {id:w.id,kind:'wheel' as const,name:w.name,grid:view==='Grid',isNew:unread(state,notificationContext==='Inventory'?'inventoryWheels':'buildWheels',w.id),
        label:w.name+', Level '+w.level+', Capacity '+used+'/'+capacity,title:w.name,color:d.color,quality:w.quality,purity:w.purity,
        meta:'Lv '+numberText(w.level,options),secondaryMeta:numberText(w.slots.filter(Boolean).length,options)+'/'+numberText(d.maxSlots,options)+' Slots',
        placement:(active.has(w.id)?'Active Wheel':'Not Active')+' / Capacity '+numberText(used,options)+'/'+numberText(capacity,options),traits:d.type,
        quest:guide&&guideHint(state,'build:choose-support'),guideNotice:guide&&guideNewNotice(state,'build:choose-support')}
    })
  },[wheels,state,notificationContext,view,options])
  return <div className={'inventory-browser ' + (compact ? 'compact-browser' : '')}>
    <CollectionTools activeWheelIds={activeWheels(state).map(w=>w.id)} filters={{...filters,quality,purity}} setFilters={setFilters} qualities={qualities} purities={purities} wheels></CollectionTools>
    <div ref={list} className={'item-list'+(view==='Grid'?' item-grid':'')} aria-label={compact ? 'Build wheel inventory' : 'Owned wheels'}>
      {!wheels.length && <p className="empty-list">No matching wheels.</p>}
      {rows.map(row=><CollectionRow key={row.id} {...row} selected={selectedId===row.id} recent={selectedId===row.id&&highlightRecent} onSelect={selectItem}/>)}
    </div><div className="list-footer">{formatNumber(wheels.length)} / {formatNumber(state.wheels.length)} Owned Wheels</div>
  </div>
}
