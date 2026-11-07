import { amount,decimal } from './numbers'
import type { Price } from './types'
import { CalculationError } from './errors'
// Frozen acquisition price interpretation 3. Do not alter accepted receipts.
export function slotchaPrice(purchased:number):Price {
 if(!Number.isSafeInteger(purchased)||purchased<0)throw new CalculationError('SLOTCHA_PRICE','Invalid slot purchase counter.')
 if(purchased===0)return {free:true}
 const n=decimal(purchased-1)
 return {rotations:amount(n.times(n.plus(1)).div(2).times(100).plus(1000))}
}
export function slotchaRerollPrice(attempt:number):Price {
 if(!Number.isSafeInteger(attempt)||attempt<0)throw new CalculationError('SLOTCHA_PRICE','Invalid reroll counter.')
 return {scraps:amount(decimal(2).pow(attempt))}
}
export const acceptedSlotchaPayment=(id:number)=>slotchaPrice(id-1).rotations??'0'
