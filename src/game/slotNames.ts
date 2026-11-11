import { SLOT_RATING_WORDS, SLOT_COLOR_WORDS, SLOT_TYPE_WORDS, SLOT_EXTRA_WORDS, SLOT_RARE_WORDS, SLOT_ADJECTIVE_CHANCES } from '../content/slotNames'
import type { SlotColor } from '../content/slotColors'
import type { SlotchaKind } from './slotchaTypes'
import type { Amount } from './numbers'
import { decimal, isAmount } from './numbers'
import { assertItemRatings } from './itemMath'
import { uniformSample } from './weightedWheel'
import { CalculationError } from './errors'
const LEGACY_BASE_WORDS:Readonly<Partial<Record<number,string>>>=Object.freeze({0:'Silly',2:'Sussy',4:'Slimy',6:'Stinky',8:'Scary'})
const CURRENT_BASE_WORDS=Object.freeze(['Silly','Short','Sussy','Splendid','Slimy','Sigma','Stinky','Sound','Scary','Slick'])
function baseDigit(base:Amount):number{
 if(!isAmount(base))throw new CalculationError('SLOT_NAME_BASE','Invalid base for slot naming.')
 const value=decimal(base)
 if(value.lte(0))throw new CalculationError('SLOT_NAME_BASE','Invalid base for slot naming.')
 const digits=value.toSignificantDigits(3).toExponential().split('e')[0].replace('.','').replace(/0+$/,'')
 const pair=digits.length===1?digits+digits:digits.slice(-2)
 return (Number(pair[0])+Number(pair[1]))%10
}
export const slotBaseWord=(base:Amount)=>LEGACY_BASE_WORDS[baseDigit(base)]??''
function nameParts(quality:number,purity:number,base:Amount,color:SlotColor,wordIndex:number,kind:SlotchaKind){
 assertItemRatings(quality,purity)
 if(!Object.hasOwn(SLOT_COLOR_WORDS,color)||!Number.isInteger(wordIndex)||wordIndex<0||wordIndex>=SLOT_COLOR_WORDS[color].length||!Object.hasOwn(SLOT_TYPE_WORDS,kind))throw new CalculationError('SLOT_NAME_INPUT','Invalid slot-name input.')
 return {rating:SLOT_RATING_WORDS[Math.ceil(Math.sqrt(quality*purity))-1],digit:baseDigit(base),color:SLOT_COLOR_WORDS[color][wordIndex],kind:SLOT_TYPE_WORDS[kind]}
}
export function generatedSlotName(quality:number,purity:number,base:Amount,color:SlotColor,wordIndex:number,kind:SlotchaKind):string{
 const p=nameParts(quality,purity,base,color,wordIndex,kind)
 return [p.rating,LEGACY_BASE_WORDS[p.digit]??'',p.color,p.kind,'Slot'].filter(Boolean).join(' ')
}

export interface SlotNameAdjectives { base:boolean; extra:number|null; rare:number|null; slowo?:boolean }
export function rollSlotNameAdjectives(random:()=>number):SlotNameAdjectives {
  const base=uniformSample(random)<SLOT_ADJECTIVE_CHANCES.base
  const extra=uniformSample(random)<SLOT_ADJECTIVE_CHANCES.extra
  const rare=uniformSample(random)<SLOT_ADJECTIVE_CHANCES.rare
  const slowo=uniformSample(random)<SLOT_ADJECTIVE_CHANCES.slowo
  return {base,slowo,extra:extra?Math.floor(uniformSample(random)*SLOT_EXTRA_WORDS.length):null,rare:rare?Math.floor(uniformSample(random)*SLOT_RARE_WORDS.length):null}
}
export function validateSlotNameAdjectives(value:SlotNameAdjectives):void {
  const index=(n:number|null,length:number)=>n===null||Number.isInteger(n)&&n>=0&&n<length
  if(!value||(value.slowo!==undefined&&typeof value.slowo!=='boolean')||typeof value.base!=='boolean'||!index(value.extra,SLOT_EXTRA_WORDS.length)||!index(value.rare,SLOT_RARE_WORDS.length))throw new CalculationError('SLOT_NAME_INPUT','Invalid frozen name adjectives.')
}
export function namedSlotName(quality:number,purity:number,base:Amount,color:SlotColor,wordIndex:number,kind:SlotchaKind,adjectives:SlotNameAdjectives):string {
  validateSlotNameAdjectives(adjectives)
  const p=nameParts(quality,purity,base,color,wordIndex,kind)
  return [p.rating,adjectives.base?CURRENT_BASE_WORDS[p.digit]:'',adjectives.extra===null?'':SLOT_EXTRA_WORDS[adjectives.extra],adjectives.rare===null?'':SLOT_RARE_WORDS[adjectives.rare],p.color,p.kind,adjectives.slowo?'Slowo':'Slot'].filter(Boolean).join(' ')
}
