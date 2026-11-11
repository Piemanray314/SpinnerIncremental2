import type {WheelInstance} from './types'
export const WHEEL_PAYMENT_REVISIONS=Object.freeze(['wheel-1','wheel-2','wheel-3','wheel-4','wheel-5','wheel-6'] as const)
export const wheelPaymentCode=(revision:WheelInstance['priceRevision'])=> (WHEEL_PAYMENT_REVISIONS.indexOf(revision)+1) as 1|2|3|4|5|6
export const wheelPaymentRevision=(code:number)=>WHEEL_PAYMENT_REVISIONS[code-1]
