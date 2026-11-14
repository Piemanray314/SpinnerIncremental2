import {slotchaReaderMaximum} from './sourceFormats'
import {hasSlotchaChoices,hasSlotchaRules,hasMuffinSlotchaRules,hasSlotchaPayment} from '../game/slotchaTypes'
import { validateSlotNameAdjectives } from '../game/slotNames'
import { SLOT_COLORS } from '../content/slotColors'
import { freshSlotcha, SLOTCHA_KINDS } from '../game/slotchaTypes'
import type { SlotchaState, SlotchaRoll, WeightedRoll } from '../game/slotchaTypes'
import { object, number, text, choice, list, tuple, boolean } from './fields'
import { encodeAmount, decodeAmount } from './amountCodec'
import type { StoredAmount } from './amountCodec'
import { SaveProblem } from './errors'
const COLOR_KEYS=Object.freeze(Object.keys(SLOT_COLORS)) as readonly (keyof typeof SLOT_COLORS)[]
interface StoredRoll<T> { e: [T, number][]; i: number; a: [number, number, number] }
interface StoredAcquisition { v:1|2|3|4|5|6|7|8; n?:[boolean,number|null,number|null]; y?:boolean; x?:[number,boolean,number]; o?:[number,number,number,number,number,number,boolean]; z?:StoredAmount; j?:number; k?:StoredAmount; h?:number; f?:[keyof typeof SLOT_COLORS,number]; i:number; t:number; d:number; c:number; type:StoredRoll<string>; quality:StoredRoll<number>; purity:StoredRoll<number>; base:StoredRoll<StoredAmount> }
export interface StoredSlotcha {
  instant?:boolean
  freeUsed:number;paidAttempts:number;accepted:number; settled:number; readyAt:number; lastSlotId:string|null
  pending:StoredAcquisition|null; offer:StoredAcquisition|null; giftGranted:boolean
}
function encodeRoll<T,U>(roll:WeightedRoll<T>,encode:(value:T)=>U):StoredRoll<U> { return {e:roll.entries.map(e=>[encode(e.value),e.weight]),i:roll.index,a:[roll.from,roll.travel,roll.to]} }
function readRoll<T>(raw:unknown,read:(raw:unknown)=>T):WeightedRoll<T> {
  const r=object(raw),a=tuple(r.a,3)
  return {entries:list(r.e,20,entry=>{const [value,weight]=tuple(entry,2);return {value:read(value),weight:number(weight)}}),index:number(r.i),from:number(a[0]),travel:number(a[1]),to:number(a[2])}
}
function encodeAcquisition(r:SlotchaRoll|null):StoredAcquisition|null {
  return r && {v:r.version,...(r.version===8?{...(r.adjectives.slowo===undefined?{}:{y:r.adjectives.slowo}),n:[r.adjectives.base,r.adjectives.extra,r.adjectives.rare] as [boolean,number|null,number|null]}:{}),...(hasMuffinSlotchaRules(r)?{x:[r.rules.lemonLevel,r.rules.fairness,r.rules.normalPriceIndex] as [number,boolean,number]}:{}),...(hasSlotchaRules(r)?{o:[r.rules.qualityMaximum,r.rules.qualityMinimum,r.rules.purityMaximum,r.rules.purityMinimum,r.rules.rngLevel,r.rules.bargainLevel,r.rules.scrapsUnlocked] as [number,number,number,number,number,number,boolean]}:{}),...(hasSlotchaPayment(r)?{z:encodeAmount(r.paidRotations)}:{}),...(hasSlotchaChoices(r)?{j:r.attempt,k:encodeAmount(r.paidScraps)}:{}),...(r.version!==1?{h:r.pauseMs,f:[r.color,r.wordIndex] as [keyof typeof SLOT_COLORS,number]}:{}),i:r.id,t:r.startedAt,d:r.stageMs,c:r.cooldownMs,type:encodeRoll(r.type,value=>value),quality:encodeRoll(r.quality,value=>value),purity:encodeRoll(r.purity,value=>value),base:encodeRoll(r.base,encodeAmount)}
}
function readAcquisition(raw:unknown,choices:boolean,muffins=false,names=false):SlotchaRoll|null {
  if(raw===null)return null
  const r=object(raw)
  if(typeof r.v==='number'&&r.v>slotchaReaderMaximum(choices,muffins,names))throw new SaveProblem('SAVE_NEWER','This slot roll needs a newer version of the game. It has been left untouched.')
  if((r.v!==1&&r.v!==2&&r.v!==3&&r.v!==4&&r.v!==5&&r.v!==6&&r.v!==7&&r.v!==8)||r.d!==3000)throw new SaveProblem('SLOTCHA_SNAPSHOT','Unsupported saved slot roll.')
  const inputs={id:number(r.i),startedAt:number(r.t),stageMs:3000 as const,cooldownMs:number(r.c),type:readRoll(r.type,value=>choice(value,SLOTCHA_KINDS)),quality:readRoll(r.quality,number),purity:readRoll(r.purity,number),base:readRoll(r.base,decodeAmount)}
  if(r.v===1)return {...inputs,version:1}
  const appearance=tuple(r.f,2)
  if(r.h!==1000)throw new SaveProblem('SLOTCHA_SNAPSHOT','Invalid landing hold.')
  const extras={pauseMs:1000 as const,color:choice(appearance[0],COLOR_KEYS),wordIndex:number(appearance[1])}
  if(r.v===2)return {...inputs,...extras,version:2}
  const paidRotations=decodeAmount(r.z)
  if(r.v===6||r.v===7||r.v===8){const p=tuple(r.o,7);const extra=(r.v===7||r.v===8)?tuple(r.x,3):null;return {...inputs,...extras,version:r.v,...(r.v===8?{adjectives:readAdjectives(r.n,r.y)}:{}),paidRotations,attempt:number(r.j),paidScraps:decodeAmount(r.k),rules:{qualityMaximum:number(p[0]),qualityMinimum:number(p[1]),purityMaximum:number(p[2]),purityMinimum:number(p[3]),rngLevel:number(p[4]),bargainLevel:number(p[5]),scrapsUnlocked:boolean(p[6]),...(extra?{lemonLevel:number(extra[0]),fairness:boolean(extra[1]),normalPriceIndex:number(extra[2])}:{})}} as SlotchaRoll}
  return r.v===3?{...inputs,...extras,version:3,paidRotations}:{...inputs,...extras,version:r.v as 4|5,paidRotations,attempt:number(r.j),paidScraps:decodeAmount(r.k)}
}
export function encodeSlotcha(state:SlotchaState):StoredSlotcha {
  return {...(state.instant?{instant:true}:{}),freeUsed:state.freeUsed,paidAttempts:state.paidAttempts,accepted:state.accepted,settled:state.settled,readyAt:state.readyAt,lastSlotId:state.lastSlotId,pending:encodeAcquisition(state.pending),offer:encodeAcquisition(state.offer),giftGranted:state.giftGranted}
}
export function readSlotcha(raw:unknown,choices=false,muffins=false,names=false,extended=false):SlotchaState {
  const s=object(raw)
  if(!extended&&s.instant!==undefined&&s.instant!==false)throw new SaveProblem('SAVE_NEWER','This instant-roll state requires a newer save schema.')
  if(!choices&&s.offer!==undefined&&s.offer!==null)throw new SaveProblem('SAVE_NEWER','This unclaimed result needs a newer version of the game. Original records were preserved.')
  return {...freshSlotcha(),instant:extended&&s.instant!==undefined?boolean(s.instant):false,freeUsed:muffins?number(s.freeUsed):Math.min(1,number(s.accepted)),paidAttempts:muffins?number(s.paidAttempts):Math.max(0,number(s.accepted)-1),accepted:number(s.accepted),settled:number(s.settled),readyAt:number(s.readyAt),lastSlotId:s.lastSlotId===null?null:text(s.lastSlotId),pending:readAcquisition(s.pending,choices,muffins,names),offer:choices?readAcquisition(s.offer,true,muffins,names):null,giftGranted:choices?boolean(s.giftGranted):false}
}

function readAdjectives(raw:unknown,slowo:unknown) {
 const a=tuple(raw,3),value={...(slowo===undefined?{}:{slowo:boolean(slowo)}),base:boolean(a[0]),extra:a[1]===null?null:number(a[1]),rare:a[2]===null?null:number(a[2])}
 validateSlotNameAdjectives(value)
 return value
}
