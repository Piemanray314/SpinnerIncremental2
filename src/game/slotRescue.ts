import {SAVE_LIMITS} from './limits'
import {STARTER} from '../content/catalog'
import {UPGRADE} from '../content/upgradeIds'
import {createSlot} from './entities'
import {grantSlotchaGift,slotchaReserved} from './slotchaGift'
import {notifyOwned} from './notifications'
import {RuleRejection} from './errors'
import type {GameState} from './types'
export const SLOT_RESCUE_COOLDOWN=24*60*60*1000
export function slotRescueProblem(state:GameState,now:number):string|null{
 if(!state.upgrades[UPGRADE.spinningForSlots])return 'Unlock Slotcha first.'
 if(state.slots.length>=3)return 'You have enough slots.'
 if(!Number.isSafeInteger(now)||now<0||now>Number.MAX_SAFE_INTEGER-SLOT_RESCUE_COOLDOWN)return 'Cannot grant slots safely.'
 if(now<state.slotRescueReadyAt)return 'The slot gift is not ready yet.'
 const count=STARTER.slots.length+4+slotchaReserved(state)
 if(state.slots.length+count>SAVE_LIMITS.slots||state.nextSlot+count>SAVE_LIMITS.nextSlot)return 'Make room for the starter slots.'
 return null
}
// Operates on the engine's private economic draft; all grants share one commit.
export function rescueSlots(next:GameState,now:number,random:()=>number):void{
 const problem=slotRescueProblem(next,now);if(problem)throw new RuleRejection(problem)
 const slots=STARTER.slots.map(([,definition])=>createSlot('s'+next.nextSlot++,definition))
 next.slots.push(...slots);next.inventory.push(...slots.map(slot=>slot.id));notifyOwned(next,slots.map(slot=>slot.id),[])
 next.slotcha.giftGranted=false;grantSlotchaGift(next,random)
 next.slotRescueReadyAt=now+SLOT_RESCUE_COOLDOWN
}
