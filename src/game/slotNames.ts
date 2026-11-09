import { SLOT_RATING_WORDS, SLOT_COLOR_WORDS, SLOT_TYPE_WORDS, SLOT_EXTRA_WORDS, SLOT_RARE_WORDS, SLOT_ADJECTIVE_CHANCES } from '../content/slotNames'
import type { SlotColor } from '../content/slotColors'
import type { SlotchaKind } from './slotchaTypes'
import type { Amount } from './numbers'
import { decimal, isAmount } from './numbers'
import { assertItemRatings } from './itemMath'
import { uniformSample } from './weightedWheel'
import { CalculationError } from './errors'
export function slotBaseWord(base: Amount): string {
  if (!isAmount(base) || decimal(base).lte(0)) throw new CalculationError('SLOT_NAME_BASE','Invalid base for slot naming.')
  // Work only with a rounded normalized mantissa, including huge/tiny amounts.
  const digits=decimal(base).toSignificantDigits(3).toExponential().split('e')[0].replace('.','').replace(/0+$/,'')
  const pair=digits.length===1 ? digits+digits : digits.slice(-2)
  const digit=(Number(pair[0])+Number(pair[1]))%10
  return ({0:'Silly',2:'Sussy',4:'Slimy',6:'Stinky',8:'Scary'} as Partial<Record<number,string>>)[digit] ?? ''
}
export function generatedSlotName(quality: number,purity: number,base: Amount,color: SlotColor,wordIndex: number,kind: SlotchaKind): string {
  assertItemRatings(quality,purity)
  if (!Object.hasOwn(SLOT_COLOR_WORDS,color) || !Number.isInteger(wordIndex) || wordIndex<0 || wordIndex>=SLOT_COLOR_WORDS[color].length || !Object.hasOwn(SLOT_TYPE_WORDS,kind)) throw new CalculationError('SLOT_NAME_INPUT','Invalid slot-name input.')
  const rating=SLOT_RATING_WORDS[Math.ceil(Math.sqrt(quality*purity))-1]
  return [rating,slotBaseWord(base),SLOT_COLOR_WORDS[color][wordIndex],SLOT_TYPE_WORDS[kind],'Slot'].filter(Boolean).join(' ')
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
  // Retain legacy generation as the validation and rating/color/type owner.
  generatedSlotName(quality,purity,base,color,wordIndex,kind)
  const rating=SLOT_RATING_WORDS[Math.ceil(Math.sqrt(quality*purity))-1]
  const digits=decimal(base).toSignificantDigits(3).toExponential().split('e')[0].replace('.','').replace(/0+$/,'')
  const pair=digits.length===1?digits+digits:digits.slice(-2)
  const digit=(Number(pair[0])+Number(pair[1]))%10
  const baseWord=['Silly','Short','Sussy','Splendid','Slimy','Sigma','Stinky','Sound','Scary','Slick'][digit]
  return [rating,adjectives.base?baseWord:'',adjectives.extra===null?'':SLOT_EXTRA_WORDS[adjectives.extra],adjectives.rare===null?'':SLOT_RARE_WORDS[adjectives.rare],SLOT_COLOR_WORDS[color][wordIndex],SLOT_TYPE_WORDS[kind],adjectives.slowo?'Slowo':'Slot'].filter(Boolean).join(' ')
}
