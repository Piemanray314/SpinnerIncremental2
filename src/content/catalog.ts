import type { SlotDefinition, WheelDefinition } from '../game/types'
import { TUNING } from './tuning'

export const SLOT_DEFINITIONS: Readonly<Record<string, SlotDefinition>> = {
  pie1: { id: 'pie1', name: 'Pie Slot', description: 'Awards pies when the pointer lands here.', color: 'brown', effect: { type: 'resource', currency: 'pies', value: '1' }, capacityCost: TUNING.slotCapacity, traits: ['Resource', 'Pies'], levelRule: 'resource-flat' },
  pie3: { id: 'pie3', name: 'Pie Slot', description: 'Awards pies when the pointer lands here.', color: 'white', effect: { type: 'resource', currency: 'pies', value: '3' }, capacityCost: TUNING.slotCapacity, traits: ['Resource', 'Pies'], levelRule: 'resource-flat' },
  add2: { id: 'add2', name: 'Addition Slot', description: 'Adds items to the main wheel’s running resource total.', color: 'green', effect: { type: 'add', target: 'main', value: '2' }, capacityCost: TUNING.slotCapacity, traits: ['Support', 'Add'], levelRule: 'support-percent' },
  times2: { id: 'times2', name: 'Multiplier Slot', description: 'Multiplies the main wheel’s running resource total.', color: 'blue', effect: { type: 'multiply', target: 'main', value: '2' }, capacityCost: TUNING.slotCapacity, traits: ['Support', 'Multiply'], levelRule: 'support-percent' },
}
export const WHEEL_DEFINITIONS: Readonly<Record<string, WheelDefinition>> = {
  'pie-frame': { id: 'pie-frame', name: 'Basic Wheel', description: 'A four-position resource wheel.', color: '#b69a70', type: 'Resource', maxSlots: 4, maxCapacity: TUNING.mainCapacity, compatibleTypes: ['Resource'], roles: ['main'], defaultCurrency: 'pies' },
  'add-frame': { id: 'add-frame', name: 'Basic Support', description: 'A one-position support wheel.', color: '#77a186', type: 'Support', maxSlots: 1, maxCapacity: TUNING.supportCapacity, compatibleTypes: ['Support'], roles: ['support'], defaultCurrency: 'pies' },
  'multiply-frame': { id: 'multiply-frame', name: 'Basic Support', description: 'A one-position support wheel.', color: '#73a6c5', type: 'Support', maxSlots: 1, maxCapacity: TUNING.supportCapacity, compatibleTypes: ['Support'], roles: ['support'], defaultCurrency: 'pies' },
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
