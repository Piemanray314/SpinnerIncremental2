import type { SlotColor } from './slotColors'
import type { WeightedEntry, SlotchaKind } from '../game/slotchaTypes'
// Frozen cosmetic interpretation shared by Slotcha versions 2/3. Preserve for accepted rolls.
export const SLOT_COLOR_WEIGHTS: readonly WeightedEntry<SlotColor>[] = Object.freeze([
  {value:'red',weight:10},{value:'orange',weight:10},{value:'yellow',weight:10},{value:'green',weight:10},{value:'blue',weight:10},{value:'purple',weight:10},{value:'brown',weight:10},{value:'gray',weight:4},{value:'white',weight:1},{value:'black',weight:1},
])
export const SLOT_RATING_WORDS = Object.freeze(['Useless','Garbage','Terrible','Lackluster','Mid','Okay','Decent','Promising','Great','Greater','Awesome','Super Awesome','Crazy Awesome','Legendary','Mythic','Transcendent','Ridiculous','Unfair','Unparalleled','Perfect'])
export const SLOT_COLOR_WORDS: Readonly<Record<SlotColor, readonly string[]>> = {
  red:['Wild','Angry','Vile','Powerful','Blood'],orange:['Fearful','Roaring','Catlike','Juicy','Tacky'],yellow:['Sunny','Shining','Bright','Blinding','Blooming'],green:['Calculating','Natural','Bamboo','Gentle','Repulsive'],blue:['Fluffy','Cloudy','Wet','Glimmering','Revitalizing'],purple:['Luxurious','Confusing','Premium','Uncanny','Mysterious'],brown:['Wood','Tacky','Organic','Tough','Boring'],gray:['Silver','Metallic','Moonlight','Sleek','Strong'],black:['Absolute','Resonating','Dooming','Deadly','Lethal'],white:['Cunning','Pure','Heavenly','Transparent','Everlasting'],
}
export const SLOT_TYPE_WORDS: Readonly<Record<SlotchaKind,string>> = {pies:'Pie',rotations:'Rotation',addition:'Addition',multiplier:'Multiplier',scraps:'Scrap'}
