import type { SlotNameAdjectives } from './slotNames'
import type {SlotchaInputs,MuffinSlotchaInputs} from './slotchaRules'
import type { SlotColor } from '../content/slotColors'
import type { Amount } from './numbers'
export const LEGACY_SLOTCHA_KINDS = ['pies', 'rotations', 'addition', 'multiplier'] as const
export const SLOTCHA_KINDS = [...LEGACY_SLOTCHA_KINDS,'scraps'] as const
export type SlotchaKind = typeof SLOTCHA_KINDS[number]
export interface WeightedEntry<T> { readonly value: T; readonly weight: number }
export interface WeightedRoll<T> { entries: WeightedEntry<T>[]; index: number; from: number; travel: number; to: number }
interface SlotchaRollInputs { id: number; startedAt: number; stageMs: 3000; cooldownMs: number
  type: WeightedRoll<SlotchaKind>; quality: WeightedRoll<number>; purity: WeightedRoll<number>; base: WeightedRoll<Amount>
}
export type SlotchaRoll = SlotchaRollInputs & ({ version:1 } | { version:2; pauseMs:1000; color:SlotColor; wordIndex:number } | { version:3; pauseMs:1000; color:SlotColor; wordIndex:number; paidRotations:Amount } | { version:4; pauseMs:1000; color:SlotColor; wordIndex:number; paidRotations:Amount; attempt:number; paidScraps:Amount } | { version:5; pauseMs:1000; color:SlotColor; wordIndex:number; paidRotations:Amount; attempt:number; paidScraps:Amount } | { version:6; pauseMs:1000; color:SlotColor; wordIndex:number; paidRotations:Amount; attempt:number; paidScraps:Amount; rules:SlotchaInputs } | {version:7;pauseMs:1000;color:SlotColor;wordIndex:number;paidRotations:Amount;attempt:number;paidScraps:Amount;rules:MuffinSlotchaInputs} | {version:8;pauseMs:1000;color:SlotColor;wordIndex:number;paidRotations:Amount;attempt:number;paidScraps:Amount;rules:MuffinSlotchaInputs;adjectives:SlotNameAdjectives})
export interface SlotchaState {instant:boolean;freeUsed:number;paidAttempts:number; accepted: number; settled: number; pending: SlotchaRoll | null; readyAt: number; lastSlotId: string | null; offer: SlotchaRoll | null; giftGranted: boolean }
export const freshSlotcha = (): SlotchaState => ({instant:false,freeUsed:0,paidAttempts:0, accepted: 0, settled: 0, pending: null, readyAt: 0, lastSlotId: null, offer: null, giftGranted: false })

export type SlotchaOffer=Extract<SlotchaRoll,{version:4|5|6|7|8}>
export const hasSlotchaChoices=(roll:SlotchaRoll|null|undefined):roll is SlotchaOffer=>!!roll&&(roll.version===4||roll.version===5||roll.version===6||roll.version===7||roll.version===8)
export const hasSlotchaRules=(roll:SlotchaRoll):roll is Extract<SlotchaRoll,{version:6|7|8}>=>roll.version===6||roll.version===7||roll.version===8
export const hasMuffinSlotchaRules=(roll:SlotchaRoll):roll is Extract<SlotchaRoll,{version:7|8}>=>roll.version===7||roll.version===8
export const hasSlotchaPayment=(roll:SlotchaRoll):roll is Exclude<SlotchaRoll,{version:1|2}>=>roll.version!==1&&roll.version!==2
