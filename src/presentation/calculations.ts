import { getSlot, slotDefinition } from '../game/entities'
import { slotValue } from '../game/trace'
import type { GameState, Trace, SlotEffect } from '../game/types'
import { formatCurrency } from './currencies'
import { EFFECT_FORMAT, formatMultiplier, formatNumber } from './numbers'
import type { FormatOptions } from './numbers'

export function slotText(state: GameState, slotId: string, wheelId?: string, options: FormatOptions = {}): string {
  return slotTextForValue(state,slotId,slotValue(state,slotId,wheelId),options)
}
export function slotTextForValue(state:GameState,slotId:string,value:string,options:FormatOptions={}) {
  return slotTextForEffect(slotDefinition(getSlot(state,slotId)).effect,value,options)
}
export function slotTextForEffect(effect:SlotEffect,value:string,options:FormatOptions={}) {
  const display = { ...EFFECT_FORMAT, ...options }
  if (effect.type === 'resource') return '+' + formatCurrency(value, effect.currency, display)
  if (effect.type === 'multiply') return formatMultiplier(value, display) + ' items'
  return '+' + formatNumber(value, display) + (value === '1' ? ' item' : ' items')
}
export const symbol = { add: '+', multiply: '×', divide: '÷', power: '^', log: 'log', value: '' }
export function expression(trace: Trace, options: FormatOptions = {}): string {
  if(trace.op==='log')return 'log'+expression(trace.children[1],options)+'('+expression(trace.children[0],options)+')'
  return trace.op === 'value' ? formatNumber(trace.value, { ...EFFECT_FORMAT, ...options }) : '(' + trace.children.map(child => expression(child, options)).join(' ' + symbol[trace.op] + ' ') + ')'
}
export function formatTraceValue(trace: Trace, options: FormatOptions = {}): string {
  const display = { ...EFFECT_FORMAT, ...options }
  switch (trace.unit) {
    case 'muffins':case 'pies': case 'rotations': case 'scraps': return formatCurrency(trace.value, trace.unit, display)
    case 'factor': return formatMultiplier(trace.value, display)
    case 'degrees': return formatNumber(trace.value, display) + (trace.value === '1' ? ' degree' : ' degrees')
    case 'count': return formatNumber(trace.value, display)
  }
}
