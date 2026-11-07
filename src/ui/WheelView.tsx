import { resultMode } from '../game/spinResults'
import { useFormatting } from './useFormatting'
import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { getSlot, slotDefinition, wheelDefinition } from '../game/entities'
import { slotValue } from '../game/trace'
import { point, wedge } from '../game/geometry'
import { EFFECT_FORMAT, wheelLabelOptions } from '../presentation/numbers'
import type { GameState, WheelInstance } from '../game/types'

export function WheelView({ wheel, state, elapsed = 0, reduced = false, showResult = false, main = false, onSelect, selectedPosition = null, disabled = false, editor = false }: {
  wheel: WheelInstance; state: GameState; elapsed?: number; reduced?: boolean; showResult?: boolean; main?: boolean
  onSelect?: (position: number) => void; selectedPosition?: number | null; disabled?: boolean; editor?: boolean
}) {
  const { formatMultiplier, formatNumber, formatCurrency, formatTraceValue, slotText } = useFormatting()
  const rotating = useRef<SVGGElement>(null), frame = wheelDefinition(wheel)
  const pending = state.pending, landing = pending?.landings.find(l => l.wheelId === wheel.id)
  const isEditor = editor || !!onSelect
  useEffect(() => {
    if (!rotating.current || !landing || !pending || reduced || isEditor) return
    const animation = rotating.current.animate([{ transform: 'rotate(' + landing.from + 'deg)' }, { transform: 'rotate(' + (landing.from + landing.travel) + 'deg)' }], { duration: pending.durationMs, easing: 'cubic-bezier(0.15, 0.65, 0.25, 1)', fill: 'forwards' })
    animation.currentTime = Math.min(elapsed, pending.durationMs)
    return () => animation.cancel()
  }, [landing, pending, elapsed, reduced, isEditor])
  const last = !pending && state.last?.landings.find(l => l.wheelId === wheel.id)
  const oldGeometry=landing??(last||null)
  const shownSlots=!isEditor&&oldGeometry&&oldGeometry.positionCount===1&&wheel.slots.length!==1?[oldGeometry.slotId]:wheel.slots
  const labels = shownSlots.map(id => {
    if (id === null) return ''
    const candidate=landing??(shownSlots!==wheel.slots?oldGeometry:null)
    const accepted = candidate?.slotId === id ? candidate : null
    const effect = accepted?.effect ?? slotDefinition(getSlot(state, id)).effect
    const value = accepted?.value ?? slotValue(state, id, wheel.id)
    return effect.type === 'multiply' ? formatMultiplier(value, isEditor ? EFFECT_FORMAT : wheelLabelOptions(value)) : (effect.type === 'add' ? '+' : '') + formatNumber(value, isEditor ? EFFECT_FORMAT : wheelLabelOptions(value))
  })
  const displayedAngle = isEditor ? 0 : landing ? reduced ? landing.to : landing.from : wheel.angle
  return <figure className={'wheel-figure ' + (main ? 'main-wheel' : 'support-wheel') + (isEditor ? ' editor-wheel' : '')} style={{ '--wheel-color': frame.color } as CSSProperties}>
    <figcaption>{wheel.name}</figcaption>
    <div className="wheel-stage"><svg viewBox="0 0 300 310" role={onSelect ? 'group' : 'img'} aria-label={wheel.name + ': ' + labels.map(v => v || 'Empty').join(', ') + (pending && !isEditor ? '. Spinning.' : last ? '. Last result: ' + (last.operation === 'none' ? 'Empty.' : formatNumber(last.value, { display: 'exact' }) + '.') : main ? '. Spin!' : '.')}>
      <title>{wheel.name + ': ' + shownSlots.map(id => id === null ? 'Empty' : shownSlots!==wheel.slots&&oldGeometry?formatTraceValue(oldGeometry.calculation,{display:'exact'}):slotText(state, id, wheel.id, { display: 'exact' })).join(', ')}</title>
      <circle cx="150" cy="150" r="142" className="wheel-rim" />
      <g ref={rotating} style={{ transformOrigin: '150px 150px', transform: 'rotate(' + displayedAngle + 'deg)' }}>
        {shownSlots.map((id, index) => ({ id, index })).sort((a, b) => Number(a.index === selectedPosition) - Number(b.index === selectedPosition)).map(({ id, index }) => {
          const center = (index + 0.5) * 360 / wheel.slots.length, position = point(center, 100)
          const chosen = selectedPosition === index && !!onSelect
          return <g key={index} role={onSelect ? 'button' : undefined} tabIndex={onSelect ? 0 : undefined} aria-label={onSelect ? 'Select position ' + (index + 1) + ': ' + (id ? labels[index] : 'Empty') : undefined} aria-pressed={onSelect ? chosen : undefined} aria-disabled={onSelect ? disabled : undefined} className={onSelect ? 'wheel-position' : undefined}
            onClick={onSelect ? () => { if (!disabled) onSelect(index) } : undefined}
            onKeyDown={onSelect ? e => { if ((e.key === 'Enter' || e.key === ' ') && !disabled) { e.preventDefault(); e.stopPropagation(); onSelect(index) } } : undefined}>
            {wheel.slots.length === 1 ? <circle cx="150" cy="150" r="138" className={'wheel-slot ' + (id === null ? 'empty-position' : '') + (chosen ? ' chosen-position' : '')} /> : <path d={wedge(index, wheel.slots.length)} className={'wheel-slot slot-tone-' + index % 2 + (id === null ? ' empty-position' : '') + (chosen ? ' chosen-position' : '')} />}
            {(id !== null || onSelect) && <text x={position.x} y={position.y} textAnchor="middle" dominantBaseline="middle" transform={isEditor ? undefined : 'rotate(' + center + ', ' + position.x + ', ' + position.y + ')'} className={'slot-label ' + (id === null ? 'empty-label' : '')}>{id === null ? '—' : labels[index]}</text>}
          </g>
        })}
      </g>
      <circle cx="150" cy="150" r="36" className="wheel-hub" />
      <text x="150" y="154" textAnchor="middle" className="hub-label">{isEditor ? onSelect ? 'Select' : 'Wheel' : pending || !main ? '' : 'Spin!'}</text>
      {!isEditor && <path d="M138 3 L162 3 L150 28 Z" className="wheel-pointer" />}
    </svg>
      {last && (resultMode(state)==='permanent'||showResult) && resultMode(state)!=='never' && !isEditor && <div key={state.last!.id} className={"wheel-result"+(resultMode(state)==='permanent'?' permanent-result':'')}><strong>{last.operation === 'none' ? 'Empty' : last.operation === 'multiply' ? formatMultiplier(last.value) : last.operation==='resource'?'+'+formatCurrency(last.value,last.currency,EFFECT_FORMAT):'+'+formatNumber(last.value, EFFECT_FORMAT)}</strong>{last.combo&&last.combo.count>0&&<small className="result-combo">[{formatNumber(last.combo.count)} Combo!]</small>}{last.critical.hits > 0 && <small className="result-critical">{formatMultiplier(last.critical.calculation.value)} Critical</small>}</div>}
    </div>
  </figure>
}
