import { UPGRADE } from '../content/upgradeIds'
import { activeWheels, getSlot, getWheel, slotCapacity, slotType, wheelCapacity } from './entities'
import { amount, decimal, plus } from './numbers'
import { NOTIFICATION_GROUPS } from './notifications'
import { supportCapacity } from './progression'
import { RuleRejection, assertNever } from './errors'
import type { GameState, ItemType } from './types'
export type ScrapKind = 'slot' | 'wheel'
export const scrapUnlocked=(state:GameState,kind:ScrapKind)=>kind==='slot'?state.upgrades[UPGRADE.spinningForSlots]>0:state.wheelScrapUnlocked||state.wheels.length>=4
export function scrapProblem(state:GameState,kind:ScrapKind,id:string):string|null {
  if(!scrapUnlocked(state,kind))return kind==='slot'?'Unlock Slotcha before scrapping slots.':'Own four wheels to unlock wheel scrapping.'
  switch(kind){
    case 'slot': {
      const slot=state.slots.find(s=>s.id===id)
      if(!slot)return 'This slot is no longer owned.'
      if(!state.inventory.includes(id))return 'Unequip this slot before scrapping it.'
      if(slotType(slot)==='Resource'&&state.slots.filter(s=>slotType(s)==='Resource').length<=1)return 'Keep at least one Resource slot.'
      return null
    }
    case 'wheel':
      if(!state.wheels.some(w=>w.id===id))return 'This wheel is no longer owned.'
      return activeWheels(state).some(w=>w.id===id)?'Unequip this wheel before scrapping it.':null
    default:return assertNever(kind,'Scrap kind')
  }
}
export interface ScrapWarning { count:number; category:ItemType|'Wheel'; message:string }
export function scrapWarning(state:GameState,kind:ScrapKind,id:string):ScrapWarning|null {
  if(scrapProblem(state,kind,id))return null
  if(kind==='slot'){
    const category=slotType(getSlot(state,id)),count=state.slots.filter(s=>slotType(s)===category).length
    return count<=4?{category,count,message:'Are you sure? You only have '+count+' '+category.toLowerCase()+' slots.'}:null
  }
  const count=state.wheels.length,positions=1+supportCapacity(state.upgrades)
  return count-1<positions?{category:'Wheel',count,message:'Are you sure? You will have '+(count-1)+' wheels for '+positions+' unlocked wheel positions.'}:null
}
export function scrapValue(state:GameState,kind:ScrapKind,id:string) {
  switch(kind){
    case 'slot': return amount(decimal(slotCapacity(getSlot(state,id))).plus(state.upgrades[UPGRADE.blueberryMuffin]))
    case 'wheel': return amount(decimal(wheelCapacity(getWheel(state,id))).div(2).plus(state.upgrades[UPGRADE.blueberryMuffin]))
    default: return assertNever(kind,'Scrap kind')
  }
}
// Called on the engine's transaction clone. Confirmation is bound to the current
// category count so a stale dialog cannot silently consume a newly scarce item.
export function scrapItem(next:GameState,kind:ScrapKind,id:string,confirmedCount?:number):void {
  const problem=scrapProblem(next,kind,id)
  if(problem)throw new RuleRejection(problem)
  const warning=scrapWarning(next,kind,id)
  if(warning&&warning.count!==confirmedCount)throw new RuleRejection(warning.message+' Confirm before scrapping.')
  const earned=scrapValue(next,kind,id)
  if(next.wheels.length>=4)next.wheelScrapUnlocked=true
  switch(kind){
    case 'slot':
      next.inventory=next.inventory.filter(value=>value!==id)
      next.slots=next.slots.filter(slot=>slot.id!==id)
      break
    case 'wheel': {
      const wheel=getWheel(next,id)
      next.inventory.push(...wheel.slots.filter((slot):slot is string=>slot!==null))
      next.wheels=next.wheels.filter(value=>value.id!==id)
      break
    }
    default:return assertNever(kind,'Scrap kind')
  }
  for(const group of NOTIFICATION_GROUPS)if(group.endsWith(kind==='slot'?'Slots':'Wheels'))next.notifications[group]=next.notifications[group].filter(value=>value!==id)
  next.prestige.earned.scraps=plus(next.prestige.earned.scraps,earned)
  next.scraps=plus(next.scraps,earned)
  next.lifetimeScraps=plus(next.lifetimeScraps,earned)
}

// The engine owns atomicity; a stale/invalid selection rejects the entire draft.
export function scrapSlots(next:GameState,ids:readonly string[]):void {
  if(!Array.isArray(ids)||!ids.length||ids.length>256||new Set(ids).size!==ids.length)throw new RuleRejection('Select available slots to scrap.')
  for(const id of ids){
    if(!next.slots.some(slot=>slot.id===id)||!next.inventory.includes(id)||next.wheels.some(wheel=>wheel.slots.includes(id)))throw new RuleRejection('Your collection changed. Review the filtered slots again.')
  }
  for(const id of ids){
    // The bulk confirmation covers scarcity warnings, but never the last Resource.
    if(slotType(getSlot(next,id))==='Resource'&&next.slots.filter(slot=>slotType(slot)==='Resource').length===1)continue
    scrapItem(next,'slot',id,scrapWarning(next,'slot',id)?.count)
  }
}
