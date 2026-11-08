import {useSlotDisplay} from './slotValueDisplay'
import type {SlotValueMode} from './slotValueDisplay'
import {slotTypeMark} from '../presentation/slotMarks'
import { startWheelAnimation } from './wheelAnimation'
import { SLOT_COLORS } from '../content/slotColors'
import { resultMode } from '../game/spinResults'
import { useFormatting } from './useFormatting'
import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { getSlot, slotDefinition, wheelDefinition } from '../game/entities'
import { slotValue } from '../game/trace'
import { point, wedge } from '../game/geometry'
import { wheelLabelOptions } from '../presentation/numbers'
import type { GameState, WheelInstance } from '../game/types'

export function WheelView({ wheel, state, elapsed = 0, reduced = false, showResult = false, main = false, onSelect, selectedPosition = null, disabled = false, editor = false, recentPosition=false, valueMode, onToggleValues, onAnimationProblem }: {
  valueMode?:SlotValueMode; onToggleValues?:()=>void
  onAnimationProblem?: (wheelId: string, failed: boolean) => void
  wheel: WheelInstance; state: GameState; elapsed?: number; reduced?: boolean; showResult?: boolean; main?: boolean
  onSelect?: (position: number) => void; selectedPosition?: number | null; disabled?: boolean; editor?: boolean; recentPosition?:boolean
}) {
  const { formatMultiplier, formatNumber, formatCurrency, formatTraceValue, slotText } = useFormatting()
  const display=useSlotDisplay(state)
  const rotating = useRef<SVGGElement>(null), frame = wheelDefinition(wheel)
  const pending = state.pending, landing = pending?.landings.find(l => l.wheelId === wheel.id)
  const isEditor = editor || !!onSelect
  useEffect(() => {
    if (!rotating.current || !landing || !pending || reduced || isEditor) return
    return startWheelAnimation(rotating.current, landing.from, landing.travel, pending.durationMs, elapsed, failed => onAnimationProblem?.(wheel.id, failed))
  }, [landing, pending, elapsed, reduced, isEditor, wheel.id, onAnimationProblem])
  const last = !pending && state.last?.landings.find(l => l.wheelId === wheel.id)
  const oldGeometry=landing??(last||null)
  const shownSlots=!isEditor&&oldGeometry&&oldGeometry.positionCount===1&&wheel.slots.length!==1?[oldGeometry.slotId]:wheel.slots
  const labels = shownSlots.map(id => {
    if (id === null) return ''
    const candidate=landing??(shownSlots!==wheel.slots?oldGeometry:null)
    const accepted = candidate?.slotId === id ? candidate : null
    const effect = accepted?.effect ?? slotDefinition(getSlot(state, id)).effect
    const value = isEditor?display.value(id,wheel.id):accepted?.value ?? slotValue(state, id, wheel.id)
    return effect.type === 'multiply' ? formatMultiplier(value, wheelLabelOptions(value)) : (effect.type === 'add' ? '+' : '') + formatNumber(value, wheelLabelOptions(value))
  })
  const displayedAngle = isEditor ? 0 : landing ? reduced ? landing.to : landing.from : wheel.angle
  return <figure className={'wheel-figure ' + (main ? 'main-wheel' : 'support-wheel') + (isEditor ? ' editor-wheel' : '')} style={{ '--wheel-color': frame.color } as CSSProperties}>
    <figcaption>{wheel.name}</figcaption>
    <div className="wheel-stage"><svg viewBox="0 0 300 310" role={onSelect ? 'group' : 'img'} aria-label={wheel.name + ': ' + labels.map(v => v || 'Empty').join(', ') + (pending && !isEditor ? '. Spinning.' : last ? '. Last result: ' + (last.operation === 'none' ? 'Empty.' : formatNumber(last.value, { display: 'exact' }) + '.') : main ? '. Spin!' : '.')}>
      <title>{wheel.name + ': ' + shownSlots.map(id => id === null ? 'Empty' : shownSlots!==wheel.slots&&oldGeometry?formatTraceValue(oldGeometry.calculation,{display:'exact'}):isEditor?display.text(id,wheel.id,{display:'exact'}):slotText(state, id, wheel.id, { display: 'exact' })).join(', ')}</title>
      <circle cx="150" cy="150" r="142" className="wheel-rim" />
      <g ref={rotating} style={{ transformOrigin: '150px 150px', transform: 'rotate(' + displayedAngle + 'deg)' }}>
        {shownSlots.map((id, index) => ({ id, index })).sort((a, b) => Number(a.index === selectedPosition) - Number(b.index === selectedPosition)).map(({ id, index }) => {
          const center = (index + 0.5) * 360 / shownSlots.length, position = point(center, 100),markPosition=point(center,58)
          const candidate=landing??(shownSlots!==wheel.slots?oldGeometry:null)
          const effect=id===null?null:candidate?.slotId===id?candidate.effect:slotDefinition(getSlot(state,id)).effect
          const mark=slotTypeMark(effect)
          const color = id === null ? null : state.slots.find(slot => slot.id === id)?.color ?? (oldGeometry?.slotId === id ? oldGeometry.slotColor : null)
          const slotStyle = { '--slot-color': color ? SLOT_COLORS[color] : SLOT_COLORS.gray, '--slot-ink': color === 'black' ? '#f4eee2' : '#382e23' } as CSSProperties
          const chosen = selectedPosition === index && !!onSelect
          return <g key={index} style={slotStyle} role={onSelect ? 'button' : undefined} tabIndex={onSelect ? 0 : undefined} aria-label={onSelect ? 'Select position ' + (index + 1) + ': ' + (id ? labels[index] : 'Empty') : undefined} aria-pressed={onSelect ? chosen : undefined} aria-disabled={onSelect ? disabled : undefined} className={onSelect ? 'wheel-position' : undefined}
            onClick={onSelect ? () => { if (!disabled) onSelect(index) } : undefined}
            onKeyDown={onSelect ? e => { if ((e.key === 'Enter' || e.key === ' ') && !disabled) { e.preventDefault(); e.stopPropagation(); onSelect(index) } } : undefined}>
            {shownSlots.length === 1 ? <circle cx="150" cy="150" r="138" className={'wheel-slot ' + (id === null ? 'empty-position' : '') + (chosen ? ' chosen-position'+(recentPosition?' last-selected-position':'') : '')} /> : <path d={wedge(index, shownSlots.length)} className={'wheel-slot' + (id === null ? ' empty-position' : '') + (chosen ? ' chosen-position'+(recentPosition?' last-selected-position':'') : '')} />}
            {mark&&<text x={markPosition.x} y={markPosition.y} textAnchor="middle" dominantBaseline="middle" transform={isEditor?undefined:'rotate('+center+', '+markPosition.x+', '+markPosition.y+')'} className="wheel-slot-mark" data-slot-mark={mark} aria-hidden="true">{mark}</text>}
            {(id !== null || onSelect) && <text x={position.x} y={position.y} textAnchor="middle" dominantBaseline="middle" transform={isEditor ? undefined : 'rotate(' + center + ', ' + position.x + ', ' + position.y + ')'} className={'slot-label ' + (id === null ? 'empty-label' : '')}>{id === null ? '—' : labels[index]}</text>}
          </g>
        })}
      </g>
      <g className={onToggleValues?'wheel-value-toggle':undefined} role={onToggleValues?'button':undefined} tabIndex={onToggleValues?0:undefined} aria-label={onToggleValues?'Slot Values: '+(valueMode==='base'?'Base':'After Multipliers'):undefined} onClick={onToggleValues?e=>{e.stopPropagation();onToggleValues()}:undefined} onKeyDown={e=>{if(onToggleValues&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();onToggleValues()}}}>
      <circle cx="150" cy="150" r="36" className="wheel-hub" />
      <text x="150" y="154" textAnchor="middle" className="hub-label">{onToggleValues ? valueMode==='base'?'Base':'Boosted' : isEditor ? onSelect ? 'Select' : 'Wheel' : pending || !main ? '' : 'Spin!'}</text></g>
      {!isEditor && <path d="M138 3 L162 3 L150 28 Z" className="wheel-pointer" />}
    </svg>
      {last && (resultMode(state)==='permanent'||showResult) && resultMode(state)!=='never' && !isEditor && <div key={state.last!.id} className={"wheel-result"+(resultMode(state)==='permanent'?' permanent-result':'')}><strong>{last.operation === 'none' ? 'Empty' : last.operation === 'multiply' ? formatMultiplier(last.value, wheelLabelOptions(last.value)) : last.operation==='resource'?'+'+formatCurrency(last.value,last.currency,wheelLabelOptions(last.value)):'+'+formatNumber(last.value, wheelLabelOptions(last.value))}</strong>{last.combo&&last.combo.count>0&&<small className="result-combo">[{formatNumber(last.combo.count)} Combo!]</small>}{last.critical.hits > 0 && <small className="result-critical">{formatMultiplier(last.critical.calculation.value,wheelLabelOptions(last.critical.calculation.value))} Critical</small>}</div>}
    </div>
  </figure>
}
