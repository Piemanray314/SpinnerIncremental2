export const SLOT_COLORS = Object.freeze({
  red: '#c68b80', orange: '#d0a27e', yellow: '#d7c389', green: '#8fa98a',
  blue: '#91aab6', purple: '#aa97af', white: '#eee8dc', gray: '#aaa59c',
  black: '#48433e', brown: '#ad9071',
})
export type SlotColor = keyof typeof SLOT_COLORS
// Explicit schema-6 cosmetic transition; current factories use definition.color.
export function legacySlotColor(definitionId: string): SlotColor {
  return definitionId === 'pie3' ? 'white' : definitionId === 'add2' ? 'green' : definitionId === 'times2' ? 'blue' : 'brown'
}
