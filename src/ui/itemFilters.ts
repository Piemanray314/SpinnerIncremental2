import type { SlotColor } from '../content/slotColors'
import type { ItemType, SlotInstance, GameState, WheelInstance } from '../game/types'
import { activeWheels, slotEffect, getSlot, slotType, wheelDefinition } from '../game/entities'
import { assertNever } from '../game/errors'
export type RatingCondition='Exactly'|'At Least'|'At Most'
export type SlotSubtype='pies'|'rotations'|'scraps'|'addition'|'multiplier'
export const CONDITIONS: readonly RatingCondition[]=['Exactly','At Least','At Most']
export const subtypeOptions=(type: 'All Types'|ItemType): readonly SlotSubtype[] => type==='Resource'?['pies','rotations','scraps']:type==='Support'?['addition','multiplier']:type==='Modifier'?[]:['pies','rotations','scraps','addition','multiplier']
export function slotSubtype(slot: SlotInstance): SlotSubtype|null {
  const effect=slotEffect(slot)
  switch(effect.type){case 'resource':return effect.currency==='muffins'?null:effect.currency;case 'add':return 'addition';case 'multiply':return 'multiplier';case 'modifier':return null;default:return assertNever(effect,'Slot subtype')}
}
// Frames have no intrinsic subtype. Wheel filtering matches any mounted slot.
export const wheelHasSubtype=(state: GameState,wheel: WheelInstance,subtype: SlotSubtype)=>wheel.slots.some(id=>id!==null && slotSubtype(getSlot(state,id))===subtype)
export const ownedRatings=(items: readonly {quality:number;purity:number}[],key:'quality'|'purity')=>[...new Set(items.map(item=>item[key]))].sort((a,b)=>a-b)
export function ratingMatches(value:number,selected:number|null,condition: RatingCondition): boolean {
  if(selected===null)return true
  switch(condition){case 'Exactly':return value===selected;case 'At Least':return value>=selected;case 'At Most':return value<=selected;default:return assertNever(condition,'Rating condition')}
}

export interface CollectionFilters {
  sort: 'Name' | 'Value' | 'Capacity' | 'Level' | 'Recent'; descending: boolean; view?: 'List' | 'Grid'; buildWheelId?: string
  placement: 'All Owned' | 'Available' | 'Equipped' | `wheel:${string}`; type: 'All Types' | ItemType
  color: SlotColor | null; quality: number | null; purity: number | null
  condition: RatingCondition; subtype: SlotSubtype | null; revealRequest?: number
}
export const defaultFilters = (availableOnly=false): CollectionFilters => ({sort:'Name',descending:false,view:'List',placement:availableOnly?'Available':'All Owned',type:'All Types',color:null,quality:null,purity:null,condition:'Exactly',subtype:null})
export function normalizedRatingFilters(items: readonly {quality:number;purity:number}[], f:CollectionFilters):CollectionFilters {
  return {...f,quality:f.quality!==null&&ownedRatings(items,'quality').includes(f.quality)?f.quality:null,purity:f.purity!==null&&ownedRatings(items,'purity').includes(f.purity)?f.purity:null}
}
function matchesRatings(item:{quality:number;purity:number}, f:CollectionFilters) {
  return ratingMatches(item.quality,f.quality,f.condition)&&ratingMatches(item.purity,f.purity,f.condition)
}
export function matchesSlotFilters(state:GameState, slot:SlotInstance, f:CollectionFilters):boolean {
  const available=state.inventory.includes(slot.id)
  const wheel=f.placement.startsWith('wheel:')?activeWheels(state).find(w=>'wheel:'+w.id===f.placement):null
  return (f.placement.startsWith('wheel:')?(!wheel||wheel.slots.includes(slot.id)):(f.placement==='All Owned'||(f.placement==='Available'?available:!available)))&&(f.type==='All Types'||slotType(slot)===f.type)&&(!f.color||f.color===slot.color)&&matchesRatings(slot,f)&&(f.subtype===null||slotSubtype(slot)===f.subtype)
}
export function matchesWheelFilters(state:GameState, wheel:WheelInstance, f:CollectionFilters):boolean {
  const active=state.loadout.mainWheelId===wheel.id||state.loadout.supportWheelIds.includes(wheel.id)
  const target=f.placement.startsWith('wheel:')?activeWheels(state).find(w=>'wheel:'+w.id===f.placement):null
  return (f.placement.startsWith('wheel:')?(!target||target.id===wheel.id):(f.placement==='All Owned'||(f.placement==='Available'?!active:active)))&&(f.type==='All Types'||wheelDefinition(wheel).type===f.type)&&matchesRatings(wheel,f)&&(f.subtype===null||wheelHasSubtype(state,wheel,f.subtype))
}

export function nextCollectionSort(filters:CollectionFilters,wheels=false):CollectionFilters {
  const options:readonly CollectionFilters['sort'][]=wheels?['Name','Capacity','Level','Recent']:['Name','Value','Capacity','Level','Recent']
  const sort=options[(options.indexOf(filters.sort)+1)%options.length]
  return {...filters,sort,descending:sort==='Recent'?true:filters.descending}
}
export function buildSlotDefaults(filters:CollectionFilters,context?:{id:string;type:ItemType}):CollectionFilters {
  if(!context||filters.buildWheelId===context.id)return filters
  return {...filters,buildWheelId:context.id,type:context.type,subtype:filters.subtype&&subtypeOptions(context.type).includes(filters.subtype)?filters.subtype:null}
}

export function placementChoices(ids:readonly string[]):CollectionFilters['placement'][] {return ['All Owned','Available','Equipped',...ids.map(id=>`wheel:${id}` as const)]}
export function nextPlacement(current:CollectionFilters['placement'],ids:readonly string[]):CollectionFilters['placement'] {const choices=placementChoices(ids);return choices[(Math.max(0,choices.indexOf(current))+1)%choices.length]}
export function placementLabel(current:CollectionFilters['placement'],ids:readonly string[]):string {if(!current.startsWith('wheel:'))return current;const index=ids.findIndex(id=>'wheel:'+id===current);return index<0?'All Owned':'Wheel '+(index+1)}
