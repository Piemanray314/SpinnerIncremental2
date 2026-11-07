import { UPGRADE } from '../content/upgradeIds'
import { activeWheels, getSlot, getWheel, slotCapacity, wheelCapacity } from './entities'
import { amount, decimal, plus } from './numbers'
import { NOTIFICATION_GROUPS } from './notifications'
import { RuleRejection, assertNever } from './errors'
import type { GameState } from './types'
export const scrapUnlocked=(state:GameState,kind:'slot'|'wheel')=>kind==='slot'&&state.upgrades[UPGRADE.spinningForSlots]>0
export const scrapProtected=(state:GameState,kind:'slot'|'wheel',id:string)=>kind==='slot'?getSlot(state,id).scrapProtected:getWheel(state,id).scrapProtected
export type ScrapKind = 'slot' | 'wheel'
export function scrapValue(state:GameState,kind:ScrapKind,id:string) {
  switch(kind){
    case 'slot': return amount(slotCapacity(getSlot(state,id)))
    case 'wheel': return amount(decimal(wheelCapacity(getWheel(state,id))).div(2))
    default: return assertNever(kind,'Scrap kind')
  }
}
// Called on the engine's transaction clone. Mounted slots survive wheel disposal.
export function scrapItem(next:GameState,kind:ScrapKind,id:string):void {
  if(!scrapUnlocked(next,kind))throw new RuleRejection(kind==='slot'?'Unlock Slotcha before scrapping slots.':'Wheel scrapping requires a future wheel-earning unlock.')
  if(scrapProtected(next,kind,id))throw new RuleRejection('Starting and upgrade-granted items cannot be scrapped.')
  const earned=scrapValue(next,kind,id)
  switch(kind){
    case 'slot':
      if(!next.inventory.includes(id))throw new RuleRejection('Unequip this slot before scrapping it.')
      next.inventory=next.inventory.filter(value=>value!==id)
      next.slots=next.slots.filter(slot=>slot.id!==id)
      break
    case 'wheel': {
      if(activeWheels(next).some(wheel=>wheel.id===id))throw new RuleRejection('Unequip this wheel before scrapping it.')
      const wheel=getWheel(next,id)
      next.inventory.push(...wheel.slots.filter((slot):slot is string=>slot!==null))
      next.wheels=next.wheels.filter(value=>value.id!==id)
      break
    }
    default:return assertNever(kind,'Scrap kind')
  }
  for(const group of NOTIFICATION_GROUPS)if(group.endsWith(kind==='slot'?'Slots':'Wheels'))next.notifications[group]=next.notifications[group].filter(value=>value!==id)
  next.scraps=plus(next.scraps,earned)
  next.lifetimeScraps=plus(next.lifetimeScraps,earned)
}
