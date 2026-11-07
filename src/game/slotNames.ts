import { SLOT_RATING_WORDS, SLOT_COLOR_WORDS, SLOT_TYPE_WORDS } from '../content/slotNames'
import type { SlotColor } from '../content/slotColors'
import type { SlotchaKind } from './slotchaTypes'
import type { Amount } from './numbers'
import { decimal, isAmount } from './numbers'
import { assertItemRatings } from './itemMath'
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
