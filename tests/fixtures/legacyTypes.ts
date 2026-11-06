type DefinitionId = 'pie1' | 'pie3' | 'add2' | 'times2'
import type { Amount } from '../../src/game/numbers'

export type Currency = 'pies' | 'rotations'
export interface Slot { id: string; definition: DefinitionId; bonus: Amount }
export interface Wheel { id: string; kind: 'main' | 'add' | 'multiply'; slots: string[]; bonus: Amount; angle: number }
export type Trace = {
  op: 'value' | 'add' | 'multiply' | 'divide'
  label: string
  source: string
  currency: Currency
  target: 'running-pies' | 'total-rotations'
  value: Amount
  children: Trace[]
}
export interface Landing {
  wheelId: string
  slotId: string
  index: number
  from: number
  travel: number
  to: number
  operation: 'pie' | 'add' | 'multiply'
  value: Amount
  base: Amount
  slotBonus: Amount
  wheelBonus: Amount
}
export interface Spin {
  id: number
  startedAt: number
  durationMs: number
  landings: Landing[]
  pies: Trace
  rotations: Trace
}
export interface Diagnostic { checkId: string; context: string; at: number }
export interface GameState {
  version: 1
  tuning: string
  revision: number
  pies: Amount
  rotations: Amount
  lifetimePies: Amount
  lifetimeRotations: Amount
  slots: Slot[]
  wheels: Wheel[]
  inventory: string[]
  nextSlot: number
  accepted: number
  settled: number
  pending: Spin | null
  last: Spin | null
  reducedMotion: boolean
  diagnostics: Diagnostic[]
}
export type Action =
  | { type: 'purchase-slot' }
  | { type: 'upgrade-slot'; slotId: string; currency: Currency }
  | { type: 'upgrade-wheel'; wheelId: string }
  | { type: 'swap'; wheelId: string; position: number; inventorySlotId: string }
  | { type: 'reorder'; wheelId: string; direction: -1 | 1 }
  | { type: 'reduced-motion'; enabled: boolean }
