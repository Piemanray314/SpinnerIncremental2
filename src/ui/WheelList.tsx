import {useCollectionState} from './collectionState'
import {useOwnershipIndex} from './ownershipContext'
import {CollectionTools} from './CollectionTools'
import {orderWheels} from './collectionOrder'
import { secondSupportId } from '../game/guide'
import {guideHint} from '../game/guideHints'
import { useFormatting } from './useFormatting'
import { useUiState } from './uiSession'
import { useItemReveal } from './useItemReveal'
import { wheelCapacity, wheelDefinition } from '../game/entities'
import type { GameState } from '../game/types'
import { ownedRatings, normalizedRatingFilters, defaultFilters, matchesWheelFilters, wheelFilter } from './itemFilters'
import { CollectionRow } from './CollectionRow'
import {useMemo} from 'react'
import {useItemSelect} from './useItemSelect'
import {formatNumber as numberText} from '../presentation/numbers'

export function WheelList({ state, selectedId, onSelect, compact = false, notificationContext = 'Inventory', revealId, revealRequest=0, highlightRecent=notificationContext==='Inventory',purchases=false }: { purchases?:boolean; state: GameState; selectedId: string | null; onSelect: (id: string) => void; compact?: boolean; notificationContext?: 'Inventory' | 'Build'; revealId?: string; revealRequest?:number; highlightRecent?:boolean }) {
  const { formatNumber,options } = useFormatting()
  const inputs=useCollectionState(state),selectItem=useItemSelect(onSelect),index=useOwnershipIndex(state)
  const list = useItemReveal(revealId,revealRequest,notificationContext==='Inventory'?purchases:undefined)
  const [filters,setFilters]=useUiState(notificationContext==='Inventory'?'Inventory:wheel':'Build:wheel',remembered=>{
    const current=remembered??defaultFilters(),target=state.wheels.find(w=>w.id===revealId)
    return target&&current.revealRequest!==revealRequest?{...(matchesWheelFilters(state,target,normalizedRatingFilters(state.wheels,current))?current:{...defaultFilters(),view:current.view}),revealRequest}:current
  })
  const {sort,descending,view='List',quality:qualityChoice,purity:purityChoice}=filters
  const qualities=useMemo(()=>ownedRatings(state.wheels,'quality'),[state.wheels]),purities=useMemo(()=>ownedRatings(state.wheels,'purity'),[state.wheels])
  const quality=qualityChoice!==null&&qualities.includes(qualityChoice)?qualityChoice:null,purity=purityChoice!==null&&purities.includes(purityChoice)?purityChoice:null
  const normalized=useMemo(()=>({...filters,quality,purity}),[filters,quality,purity])
  const wheels = useMemo(()=>orderWheels(inputs,inputs.wheels.filter(wheelFilter(inputs,normalized)),{sort,descending}),[inputs,normalized,sort,descending])
  const notices=state.notifications[notificationContext==='Inventory'?'inventoryWheels':'buildWheels'],showNotices=state.showNotifications
  const unreadIds=useMemo(()=>new Set(showNotices?notices:[]),[showNotices,notices])
  const guideStep=state.guide.step,supportQuest=guideHint(state,'build:choose-support')
  const rows=useMemo(()=>{
    const active=index.active
    return wheels.map(w=>{
      const d=wheelDefinition(w),used=index.used(w),capacity=wheelCapacity(w,inputs)
      const guide=notificationContext==='Build'&&d.roles.includes('support')&&!active.has(w.id)&&(guideStep!==7||w.id===secondSupportId)
      return {id:w.id,kind:'wheel' as const,name:w.name,grid:view==='Grid',isNew:unreadIds.has(w.id),
        label:w.name+', Level '+w.level+', Capacity '+used+'/'+capacity,title:w.name,color:d.color,quality:w.quality,purity:w.purity,
        meta:'Lv '+numberText(w.level,options),secondaryMeta:numberText(w.slots.filter(Boolean).length,options)+'/'+numberText(d.maxSlots,options)+' Slots',
        placement:(active.has(w.id)?'Equipped':'Not Equipped')+' / Capacity '+numberText(used,options)+'/'+numberText(capacity,options),traits:d.type,
        quest:guide&&supportQuest}
    })
  },[wheels,unreadIds,guideStep,supportQuest,notificationContext,view,options,index,inputs])
  return <div className={'inventory-browser ' + (compact ? 'compact-browser' : '')}>
    <CollectionTools activeWheelIds={index.positionIds} filters={{...filters,quality,purity}} setFilters={setFilters} qualities={qualities} purities={purities} wheels></CollectionTools>
    <div ref={list} className={'item-list'+(view==='Grid'?' item-grid':'')} aria-label={compact ? 'Build wheel inventory' : 'Owned wheels'}>
      {!wheels.length && <p className="empty-list">No matching wheels.</p>}
      {rows.map(row=><CollectionRow key={row.id} {...row} selected={selectedId===row.id} recent={selectedId===row.id&&highlightRecent} onSelect={selectItem} purchaseItem={purchases?index.wheels.get(row.id):undefined}/>)}
    </div><div className="list-footer">{formatNumber(wheels.length)} / {formatNumber(state.wheels.length)} Owned Wheels</div>
  </div>
}
