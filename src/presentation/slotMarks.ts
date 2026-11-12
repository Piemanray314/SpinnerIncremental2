import type {SlotEffect} from '../game/types'
import {assertNever} from '../game/errors'
export type SlotMark='R'|'S'|'+'|'×'
// Type/currency determine the mark, independent of instance names and colors.
export function slotTypeMark(effect:SlotEffect|null|undefined):SlotMark|null{
 if(!effect)return null
 switch(effect.type){
  case 'resource':return effect.currency==='rotations'?'R':effect.currency==='scraps'?'S':null
  case 'add':return '+'
  case 'multiply':return '×'
  case 'modifier':return null
  default:return assertNever(effect,'Slot type mark')
 }
}
