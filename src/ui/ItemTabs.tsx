import {wheelCategoryUnlocked} from '../game/guide'
import type { GameState } from '../game/types'
import { unread } from '../game/notifications'
import { NewBadge } from './NewBadge'

export function ItemTabs({ state, context, kind, select }: { state: GameState; context: 'Inventory' | 'Build'; kind: 'slot' | 'wheel'; select: (kind: 'slot' | 'wheel') => void }) {
  return <div className="shop-tabs-row"><div className="category-tabs" role="tablist" aria-label={context + ' Category'}>{(['slot', 'wheel'] as const).filter(item=>item==='slot'||context==='Build'||wheelCategoryUnlocked(state)).map(item => {
    const group = context === 'Inventory' ? item === 'slot' ? 'inventorySlots' : 'inventoryWheels' : item === 'slot' ? 'buildSlots' : 'buildWheels'
    return <button key={item} role="tab" aria-selected={kind === item} aria-description={unread(state, group) ? 'New Items' : undefined} onClick={() => select(item)}>{item === 'slot' ? 'Slots' : 'Wheels'}<NewBadge visible={unread(state, group)} /></button>
  })}</div></div>
}
