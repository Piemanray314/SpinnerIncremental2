import { SLOT_COLORS } from '../content/slotColors'
import { freshSlotcha, SLOTCHA_KINDS } from '../game/slotchaTypes'
import type { SlotchaState, SlotchaRoll, WeightedRoll } from '../game/slotchaTypes'
import { object, number, text, choice, list, tuple, boolean } from './fields'
import { encodeAmount, decodeAmount } from './amountCodec'
import type { StoredAmount } from './amountCodec'
import { SaveProblem } from './errors'
interface StoredRoll<T> { e: [T, number][]; i: number; a: [number, number, number] }
interface StoredAcquisition { v:1|2|3|4|5|6; o?:[number,number,number,number,number,number,boolean]; z?:StoredAmount; j?:number; k?:StoredAmount; h?:number; f?:[keyof typeof SLOT_COLORS,number]; i:number; t:number; d:number; c:number; type:StoredRoll<string>; quality:StoredRoll<number>; purity:StoredRoll<number>; base:StoredRoll<StoredAmount> }
export interface StoredSlotcha {
  accepted:number; settled:number; readyAt:number; lastSlotId:string|null
  pending:StoredAcquisition|null; offer:StoredAcquisition|null; giftGranted:boolean
}
function encodeRoll<T,U>(roll:WeightedRoll<T>,encode:(value:T)=>U):StoredRoll<U> { return {e:roll.entries.map(e=>[encode(e.value),e.weight]),i:roll.index,a:[roll.from,roll.travel,roll.to]} }
function readRoll<T>(raw:unknown,read:(raw:unknown)=>T):WeightedRoll<T> {
  const r=object(raw),a=tuple(r.a,3)
  return {entries:list(r.e,20,entry=>{const [value,weight]=tuple(entry,2);return {value:read(value),weight:number(weight)}}),index:number(r.i),from:number(a[0]),travel:number(a[1]),to:number(a[2])}
}
function encodeAcquisition(r:SlotchaRoll|null):StoredAcquisition|null {
  return r && {v:r.version,...(r.version===6?{o:[r.rules.qualityMaximum,r.rules.qualityMinimum,r.rules.purityMaximum,r.rules.purityMinimum,r.rules.rngLevel,r.rules.bargainLevel,r.rules.scrapsUnlocked] as [number,number,number,number,number,number,boolean]}:{}),...((r.version===3||(r.version===4||r.version===5||r.version===6))?{z:encodeAmount(r.paidRotations)}:{}),...((r.version===4||r.version===5||r.version===6)?{j:r.attempt,k:encodeAmount(r.paidScraps)}:{}),...(r.version!==1?{h:r.pauseMs,f:[r.color,r.wordIndex] as [keyof typeof SLOT_COLORS,number]}:{}),i:r.id,t:r.startedAt,d:r.stageMs,c:r.cooldownMs,type:encodeRoll(r.type,value=>value),quality:encodeRoll(r.quality,value=>value),purity:encodeRoll(r.purity,value=>value),base:encodeRoll(r.base,encodeAmount)}
}
function readAcquisition(raw:unknown,choices:boolean):SlotchaRoll|null {
  if(raw===null)return null
  const r=object(raw)
  if(typeof r.v==='number'&&r.v>(choices?6:3))throw new SaveProblem('SAVE_NEWER','This slot roll needs a newer version of the game. It has been left untouched.')
  if((r.v!==1&&r.v!==2&&r.v!==3&&r.v!==4&&r.v!==5&&r.v!==6)||r.d!==3000)throw new SaveProblem('SLOTCHA_SNAPSHOT','Unsupported saved slot roll.')
  const inputs={id:number(r.i),startedAt:number(r.t),stageMs:3000 as const,cooldownMs:number(r.c),type:readRoll(r.type,value=>choice(value,SLOTCHA_KINDS)),quality:readRoll(r.quality,number),purity:readRoll(r.purity,number),base:readRoll(r.base,decodeAmount)}
  if(r.v===1)return {...inputs,version:1}
  const appearance=tuple(r.f,2)
  if(r.h!==1000)throw new SaveProblem('SLOTCHA_SNAPSHOT','Invalid landing hold.')
  const extras={pauseMs:1000 as const,color:choice(appearance[0],Object.keys(SLOT_COLORS) as (keyof typeof SLOT_COLORS)[]),wordIndex:number(appearance[1])}
  if(r.v===2)return {...inputs,...extras,version:2}
  const paidRotations=decodeAmount(r.z)
  if(r.v===6){const p=tuple(r.o,7);return {...inputs,...extras,version:6,paidRotations,attempt:number(r.j),paidScraps:decodeAmount(r.k),rules:{qualityMaximum:number(p[0]),qualityMinimum:number(p[1]),purityMaximum:number(p[2]),purityMinimum:number(p[3]),rngLevel:number(p[4]),bargainLevel:number(p[5]),scrapsUnlocked:boolean(p[6])}}}
  return r.v===3?{...inputs,...extras,version:3,paidRotations}:{...inputs,...extras,version:r.v as 4|5,paidRotations,attempt:number(r.j),paidScraps:decodeAmount(r.k)}
}
export function encodeSlotcha(state:SlotchaState):StoredSlotcha {
  return {accepted:state.accepted,settled:state.settled,readyAt:state.readyAt,lastSlotId:state.lastSlotId,pending:encodeAcquisition(state.pending),offer:encodeAcquisition(state.offer),giftGranted:state.giftGranted}
}
export function readSlotcha(raw:unknown,choices=false):SlotchaState {
  const s=object(raw)
  if(!choices&&s.offer!==undefined&&s.offer!==null)throw new SaveProblem('SAVE_NEWER','This unclaimed result needs a newer version of the game. Original records were preserved.')
  return {...freshSlotcha(),accepted:number(s.accepted),settled:number(s.settled),readyAt:number(s.readyAt),lastSlotId:s.lastSlotId===null?null:text(s.lastSlotId),pending:readAcquisition(s.pending,choices),offer:choices?readAcquisition(s.offer,true):null,giftGranted:choices?boolean(s.giftGranted):false}
}
