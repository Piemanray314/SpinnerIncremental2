import { GuideBadge } from './GuideBadge'
import type { Action } from '../game/types'
import {wheelCategoryUnlocked} from '../game/guide'
import type { GameState } from '../game/types'
import { unread } from '../game/notifications'
import { NewBadge } from './NewBadge'

export function ItemTabs({ state, context, kind, select, action }: { state: GameState; context: 'Inventory' | 'Build'; kind: 'slot' | 'wheel'; select: (kind: 'slot' | 'wheel') => void; action?:(a:Action)=>void }) {
  return <div className="shop-tabs-row"><div className="category-tabs" role="tablist" aria-label={context + ' Category'}>{(['slot', 'wheel'] as const).filter(item=>item==='slot'||context==='Build'||wheelCategoryUnlocked(state)).map(item => {
    const group = context === 'Inventory' ? item === 'slot' ? 'inventorySlots' : 'inventoryWheels' : item === 'slot' ? 'buildSlots' : 'buildWheels'
    return <button key={item} role="tab" aria-selected={kind === item} aria-description={unread(state, group) ? 'New Items' : undefined} onClick={() => {select(item);action?.({type:'seen-guide',targets:[`${context}:${item}`]})}}>{item === 'slot' ? 'Slots' : 'Wheels'}<NewBadge visible={unread(state, group)} /><GuideBadge state={state} target={`${context}:${item}`} hasItemNotice={unread(state,group)} /></button>
  })}</div></div>
}
