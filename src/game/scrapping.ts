import { UPGRADE } from '../content/upgradeIds'
import { activeWheels, getSlot, getWheel, slotCapacity, slotType, wheelCapacity } from './entities'
import { amount, decimal, plus } from './numbers'
import { NOTIFICATION_GROUPS } from './notifications'
import { supportCapacity } from './progression'
import {FEED_UNLOCK} from './featureGates'
import { RuleRejection, assertNever } from './errors'
import type { GameState, ItemType,WheelInstance } from './types'
type ScrapState=Pick<GameState,'slots'|'wheels'|'inventory'|'loadout'|'upgrades'> & {prestige:Pick<GameState['prestige'],'feeds'>}
export type ScrapKind = 'slot' | 'wheel'
// The old saved wheelScrapUnlocked flag remains historical provenance; current
// individual and filtered wheel disposal both follow the Wheelcha milestone.
export const scrapUnlocked=(state:ScrapState,kind:ScrapKind)=>kind==='slot'?state.upgrades[UPGRADE.spinningForSlots]>0:state.prestige.feeds>=FEED_UNLOCK.wheelcha
export function scrapProblem(state:ScrapState,kind:ScrapKind,id:string,allowMounted=false):string|null {
  if(!scrapUnlocked(state,kind))return kind==='slot'?'Unlock Slotcha before scrapping slots.':'Unlock Wheelcha before scrapping wheels.'
  switch(kind){
    case 'slot': {
      const slot=state.slots.find(s=>s.id===id)
      if(!slot)return 'This slot is no longer owned.'
      if(!allowMounted&&!state.inventory.includes(id))return 'Unequip this slot before scrapping it.'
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
export function scrapWarning(state:ScrapState,kind:ScrapKind,id:string):ScrapWarning|null {
  if(scrapProblem(state,kind,id))return null
  if(kind==='slot'){
    const category=slotType(getSlot(state,id)),count=state.slots.filter(s=>slotType(s)===category).length
    return count<=4?{category,count,message:'Are you sure? You only have '+count+' '+category.toLowerCase()+' slots.'}:null
  }
  const count=state.wheels.length,positions=1+supportCapacity(state.upgrades)
  return count-1<positions?{category:'Wheel',count,message:'Are you sure? You will have '+(count-1)+' wheels for '+positions+' unlocked wheel positions.'}:null
}
const wheelScrapValue=(state:GameState,wheel:WheelInstance)=>amount(decimal(wheelCapacity(wheel,state)).div(2).plus(state.upgrades[UPGRADE.blueberryMuffin]))
export function scrapValue(state:GameState,kind:ScrapKind,id:string) {
  switch(kind){
    case 'slot': return amount(decimal(slotCapacity(getSlot(state,id))).plus(state.upgrades[UPGRADE.blueberryMuffin]))
    case 'wheel': return wheelScrapValue(state,getWheel(state,id))
    default: return assertNever(kind,'Scrap kind')
  }
}
// Called on the engine's transaction clone. Confirmation is bound to the current
// category count so a stale dialog cannot silently consume a newly scarce item.
export function scrapItem(next:GameState,kind:ScrapKind,id:string,confirmedCount?:number):void {
  const problem=scrapProblem(next,kind,id)
  if(problem)throw new RuleRejection(problem)
  const warning=scrapWarning(next,kind,id)
  if(next.confirmScrapping&&warning&&warning.count!==confirmedCount)throw new RuleRejection(warning.message+' Confirm before scrapping.')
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
export function scrapSlots(next:GameState,ids:readonly string[]):boolean{
 if(!Array.isArray(ids)||!ids.length||ids.length>256||new Set(ids).size!==ids.length)throw new RuleRejection('Select available slots to scrap.')
 const owned=new Map(next.slots.map(slot=>[slot.id,slot])),inventory=new Set(next.inventory),mounted=new Set(next.wheels.flatMap(wheel=>wheel.slots.filter(id=>id!==null)))
 const counts=new Map<ItemType,number>()
 for(const slot of next.slots){const category=slotType(slot);counts.set(category,(counts.get(category)??0)+1)}
 for(const id of ids)if(!owned.has(id)||!inventory.has(id)||mounted.has(id))throw new RuleRejection('Your collection changed. Review the filtered slots again.')
 const consumed=new Set<string>()
 for(const id of ids){
  const slot=owned.get(id)!,category=slotType(slot)
  if(category==='Resource'&&counts.get(category)===1)continue
  if(!scrapUnlocked(next,'slot'))throw new RuleRejection('Unlock Slotcha before scrapping slots.')
  const earned=amount(decimal(slotCapacity(slot)).plus(next.upgrades[UPGRADE.blueberryMuffin]))
  next.prestige.earned.scraps=plus(next.prestige.earned.scraps,earned);next.scraps=plus(next.scraps,earned);next.lifetimeScraps=plus(next.lifetimeScraps,earned)
  consumed.add(id);counts.set(category,counts.get(category)!-1)
 }
 if(consumed.size){next.inventory=next.inventory.filter(id=>!consumed.has(id));next.slots=next.slots.filter(slot=>!consumed.has(slot.id));for(const group of NOTIFICATION_GROUPS)if(group.endsWith('Slots'))next.notifications[group]=next.notifications[group].filter(id=>!consumed.has(id));if(next.wheels.length>=4)next.wheelScrapUnlocked=true}
 return consumed.size>0
}

// Validate every wheel before removing any; rewards and notification cleanup
// share the individual path's rules without rescanning the collection per item.
export function scrapWheels(next:GameState,ids:readonly string[],confirmedCount?:number):void{
 if(!scrapUnlocked(next,'wheel'))throw new RuleRejection('Unlock Wheelcha before scrapping wheels.')
 if(!Array.isArray(ids)||!ids.length||ids.length>next.wheels.length||new Set(ids).size!==ids.length)throw new RuleRejection('Select available wheels to scrap.')
 const owned=new Map(next.wheels.map(wheel=>[wheel.id,wheel])),active=new Set(activeWheels(next).map(wheel=>wheel.id))
 for(const id of ids)if(!owned.has(id)||active.has(id))throw new RuleRejection('Your collection changed. Review the filtered wheels again.')
 if(next.confirmScrapping&&confirmedCount!==next.wheels.length)throw new RuleRejection('Your collection changed. Confirm the filtered wheels again.')
 for(const id of ids){const wheel=owned.get(id)!,earned=wheelScrapValue(next,wheel);next.inventory.push(...wheel.slots.filter((slot):slot is string=>slot!==null));next.prestige.earned.scraps=plus(next.prestige.earned.scraps,earned);next.scraps=plus(next.scraps,earned);next.lifetimeScraps=plus(next.lifetimeScraps,earned)}
 const removed=new Set(ids)
 next.wheels=next.wheels.filter(wheel=>!removed.has(wheel.id))
 for(const group of NOTIFICATION_GROUPS)if(group.endsWith('Wheels'))next.notifications[group]=next.notifications[group].filter(id=>!removed.has(id))
}

export function equippedScrapProblem(state:GameState,wheelId:string,position:number,id:string):string|null{
 const wheel=state.wheels.find(w=>w.id===wheelId)
 if(!wheel||!Number.isInteger(position)||position<0||wheel.slots[position]!==id)return 'The equipped slot changed. Select it again.'
 if(state.pending&&activeWheels(state).some(w=>w.id===wheelId))return 'Finish the spin before scrapping an active slot.'
 return scrapProblem(state,'slot',id,true)
}
export function scrapEquippedSlot(next:GameState,wheelId:string,position:number,id:string,confirmedCount?:number):void{
 const problem=equippedScrapProblem(next,wheelId,position,id);if(problem)throw new RuleRejection(problem)
 getWheel(next,wheelId).slots[position]=null;next.inventory.push(id)
 scrapItem(next,'slot',id,confirmedCount)
}

export function scrapConfirmation(state:ScrapState,kind:ScrapKind,id:string):ScrapWarning{
 const category=kind==='wheel'?'Wheel':slotType(getSlot(state,id)),count=kind==='wheel'?state.wheels.length:state.slots.filter(s=>slotType(s)===category).length
 return {category,count,message:'Are you sure you want to scrap'}
}
