import type { ItemType, SlotInstance, GameState, WheelInstance } from '../game/types'
import { slotEffect, getSlot } from '../game/entities'
import { ConfigurationError, assertNever } from '../game/errors'
export type RatingCondition='Exactly'|'At Least'|'At Most'
export type SlotSubtype='pies'|'rotations'|'addition'|'multiplier'
export const CONDITIONS: readonly RatingCondition[]=['Exactly','At Least','At Most']
export const subtypeOptions=(type: 'All Types'|ItemType): readonly SlotSubtype[] => type==='Resource'?['pies','rotations']:type==='Support'?['addition','multiplier']:type==='Modifier'?[]:['pies','rotations','addition','multiplier']
export function slotSubtype(slot: SlotInstance): SlotSubtype|null {
  const effect=slotEffect(slot)
  switch(effect.type){case 'resource':if(effect.currency==='scraps')throw new ConfigurationError('SLOT_SUBTYPE','Scraps is not a supported slot resource.');return effect.currency;case 'add':return 'addition';case 'multiply':return 'multiplier';case 'modifier':return null;default:return assertNever(effect,'Slot subtype')}
}
// Frames have no intrinsic subtype. Wheel filtering matches any mounted slot.
export const wheelHasSubtype=(state: GameState,wheel: WheelInstance,subtype: SlotSubtype)=>wheel.slots.some(id=>id!==null && slotSubtype(getSlot(state,id))===subtype)
export const ownedRatings=(items: readonly {quality:number;purity:number}[],key:'quality'|'purity')=>[...new Set(items.map(item=>item[key]))].sort((a,b)=>a-b)
export function ratingMatches(value:number,selected:number|null,condition: RatingCondition): boolean {
  if(selected===null)return true
  switch(condition){case 'Exactly':return value===selected;case 'At Least':return value>=selected;case 'At Most':return value<=selected;default:return assertNever(condition,'Rating condition')}
}
