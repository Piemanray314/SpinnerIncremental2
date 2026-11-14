import { assertNever } from './errors'
import { activeWheels } from './entities'
import type { Action,GameState } from './types'
// Frozen pending rewards may coexist with level purchases. Active placement
// changes wait; unequipped wheels have no mounted slots.
export function spinEditProblem(state:GameState,action:Action):string|null {
 if(!state.pending)return null
 const active=(id:string)=>activeWheels(state).some(w=>w.id===id)
 switch(action.type){
  case 'swap':case 'remove-slot':case 'remove-all-slots':return active(action.wheelId)?'Finish the spin before changing an active wheel’s slots.':null
  case 'move-slot':return active(action.wheelId)||active(action.targetWheelId)?'Finish the spin before changing an active wheel’s slots.':null
  case 'add-wheel':case 'remove-wheel':case 'swap-wheel':case 'reorder':return 'Finish the spin before changing the active wheel loadout.'
  case 'scrap-equipped':return active(action.wheelId)?'Finish the spin before scrapping an active slot.':null
  case 'scrap-filtered':return action.kind==='wheel'?action.ids.some(active)?'Finish the spin before scrapping an active wheel.':null:action.ids.some(id=>state.wheels.some(w=>active(w.id)&&w.slots.includes(id)))?'Finish the spin before scrapping an active slot.':null
  case 'scrap':return action.kind==='wheel'?active(action.id)?'Finish the spin before scrapping an active wheel.':null:state.wheels.some(w=>active(w.id)&&w.slots.includes(action.id))?'Finish the spin before scrapping an active slot.':null
  case 'confirm-wheel-replacement':case 'drag-and-drop':case 'rescue-slots':case 'confirm-scrapping':case 'feed-animation':case 'finish-feed-animation':case 'automation-enabled':case 'auto-upgrades':case 'slotcha-filter':case 'automation':case 'gui-scale':case 'claim-slotcha-gift':case 'rename-item':case 'upgrade-slot':case 'prestige-slot':case 'upgrade-wheel':case 'buy-global':case 'clear-notifications':case 'hide-maxed':case 'number-format':case 'reduced-motion':case 'wheel-results':case 'notifications':case 'seen-item':case 'seen-slotcha':case 'automatic':case 'dismiss-welcome':case 'seen-guide':case 'seen-upgrade':case 'seen-quest':case 'hide-quest-highlights':case 'spin-results':return null
  default:return assertNever(action,'Spin edit action')
 }
}
