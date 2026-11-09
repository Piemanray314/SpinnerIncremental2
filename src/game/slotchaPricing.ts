import {UPGRADE} from '../content/upgradeIds'
import type {GameState} from './types'
import { amount,decimal } from './numbers'
import type { Price } from './types'
import { CalculationError } from './errors'
// Frozen acquisition price interpretation 3. Do not alter accepted receipts.
export function slotchaPriceV1(purchased:number):Price {
 if(!Number.isSafeInteger(purchased)||purchased<0)throw new CalculationError('SLOTCHA_PRICE','Invalid slot purchase counter.')
 if(purchased===0)return {free:true}
 const n=decimal(purchased-1)
 return {rotations:amount(n.times(n.plus(1)).div(2).times(100).plus(1000))}
}
export function slotchaRerollPrice(attempt:number):Price {
 if(!Number.isSafeInteger(attempt)||attempt<0)throw new CalculationError('SLOTCHA_PRICE','Invalid reroll counter.')
 return {scraps:amount(decimal(2).pow(attempt))}
}
export const acceptedSlotchaPayment=(id:number)=>slotchaPriceV1(id-1).rotations??'0'

// New purchases: Free,1000,1100,1304,1620,...; x=0 for the first paid roll.
export function slotchaPrice(purchased:number,bargainLevel=0):Price{
 if(!Number.isSafeInteger(purchased)||purchased<0)throw new CalculationError('SLOTCHA_PRICE','Invalid slot purchase counter.')
 if(!Number.isSafeInteger(bargainLevel)||bargainLevel<0)throw new CalculationError('SLOTCHA_PRICE','Invalid discount level.')
 if(purchased===0)return {free:true}
 const x=decimal(purchased-1)
 return {rotations:amount(x.pow(2).plus(x).times(50).plus(x.pow(4).div(4).floor()).plus(1000).div(decimal(bargainLevel).plus(1)).floor().clamp(1,Infinity))}
}
export const currentSlotchaPayment=(id:number)=>slotchaPrice(id-1).rotations??'0'

export const freeSlotchaRemaining=(state:GameState)=>Math.max(0,1+state.upgrades[UPGRADE.bananaMuffin]-state.slotcha.freeUsed)
export const currentSlotchaPrice=(state:GameState)=>slotchaPrice(freeSlotchaRemaining(state)>0?0:state.slotcha.paidAttempts+1,state.upgrades[UPGRADE.bargain])

export const slotchaHasCooldown=(state:GameState)=>state.prestige.feeds<3&&freeSlotchaRemaining(state)===0
