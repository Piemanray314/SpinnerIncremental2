import {immutable} from './immutable'
import type { SlotDefinition, WheelDefinition } from '../game/types'
import { TUNING } from './tuning'

export const SLOT_DEFINITIONS: Readonly<Record<string, SlotDefinition>> = {
  scrap:{id:'scrap',name:'Scrap Slot',description:'Awards scraps when the pointer lands here.',color:'gray',effect:{type:'resource',currency:'scraps',value:'0.015'},traits:['Resource','Scraps'],levelRule:'quality-level'},
  pie1: { id: 'pie1', name: 'Pie Slot', description: 'Awards pies when the pointer lands here.', color: 'brown', effect: { type: 'resource', currency: 'pies', value: '1' }, traits: ['Resource', 'Pies'], levelRule: 'quality-level' },
  pie3: { id: 'pie3', name: 'Pie Slot', description: 'Awards pies when the pointer lands here.', color: 'white', effect: { type: 'resource', currency: 'pies', value: '3' }, traits: ['Resource', 'Pies'], levelRule: 'quality-level' },
  rotation: { id: 'rotation', name: 'Rotation Slot', description: 'Awards rotations when the pointer lands here.', color: 'gray', effect: { type: 'resource', currency: 'rotations', value: '0.1' }, traits: ['Resource', 'Rotations'], levelRule: 'quality-level' },
  add2: { id: 'add2', name: 'Addition Slot', description: 'Adds items to the main wheel’s running resource total.', color: 'green', effect: { type: 'add', target: 'main', value: '2' }, traits: ['Support', 'Add'], levelRule: 'quality-level' },
  times2: { id: 'times2', name: 'Multiplier Slot', description: 'Multiplies the main wheel’s running resource total.', color: 'blue', effect: { type: 'multiply', target: 'main', value: '1.5' }, traits: ['Support', 'Multiply'], levelRule: 'quality-level' },
}
export const WHEEL_DEFINITIONS: Readonly<Record<string, WheelDefinition>> = {
  'pie-frame': { id: 'pie-frame', name: 'Basic Wheel', description: 'A four-position resource wheel.', color: '#b69a70', type: 'Resource', baseValue: '1', maxSlots: 4, maxCapacity: TUNING.mainCapacity, compatibleTypes: ['Resource'], roles: ['main'], defaultCurrency: 'pies' },
  'add-frame': { id: 'add-frame', name: 'Basic Support', description: 'A five-position support wheel.', color: '#77a186', type: 'Support', baseValue: '1', maxSlots: 5, maxCapacity: 5, compatibleTypes: ['Support'], roles: ['support'], defaultCurrency: 'pies' },
  'multiply-frame': { id: 'multiply-frame', name: 'Basic Support', description: 'A six-position support wheel.', color: '#73a6c5', type: 'Support', baseValue: '1', maxSlots: 6, maxCapacity: 6, compatibleTypes: ['Support'], roles: ['support'], defaultCurrency: 'pies' },
}
// Instance IDs carry identity only. Names may be duplicated or changed independently.
export interface StarterRecipe {
  readonly slots: readonly (readonly [string, string])[]
  readonly wheels: readonly { readonly id: string; readonly definitionId: string; readonly slots: readonly (string | null)[] }[]
  readonly inventory: readonly string[]; readonly mainWheelId: string; readonly supportWheelIds: readonly string[]; readonly nextSlot: number
}
export const STARTER: StarterRecipe = {
  slots: [['s1', 'pie1'], ['s2', 'pie3'], ['s3', 'pie1'], ['s4', 'pie3'], ['s5', 'pie1']],
  wheels: [
    { id: 'main', definitionId: 'pie-frame', slots: ['s1', 's2', 's3', 's4'] },
  ],
  inventory: ['s5'], mainWheelId: 'main', supportWheelIds: [] as readonly string[], nextSlot: 6,
} as const
export const SUPPORT_GRANTS = {
  addition: { wheelId: 'add', wheelDefinitionId: 'add-frame', slotDefinitionId: 'add2' },
  multiplication: { wheelId: 'multiply', wheelDefinitionId: 'multiply-frame', slotDefinitionId: 'times2' },
} as const

immutable(SLOT_DEFINITIONS);immutable(WHEEL_DEFINITIONS);immutable(STARTER);immutable(SUPPORT_GRANTS)
