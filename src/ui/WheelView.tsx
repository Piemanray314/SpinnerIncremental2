import {useOwnershipIndex} from './ownershipContext'
import {slotTextForEffect} from '../presentation/calculations'
import {useSlotDisplay} from './slotValueDisplay'
import type {SlotValueMode} from './slotValueDisplay'
import {slotTypeMark} from '../presentation/slotMarks'
import { startWheelAnimation } from './wheelAnimation'
import { SLOT_COLORS } from '../content/slotColors'
import { resultMode } from '../game/spinResults'
import { useFormatting } from './useFormatting'
import { useEffect, useRef, useMemo, useEffectEvent, useId } from 'react'
import type { CSSProperties } from 'react'
import { slotDefinition, wheelDefinition } from '../game/entities'
import { point, wedge } from '../game/geometry'
import { wheelLabelOptions } from '../presentation/numbers'
import type { GameState, WheelInstance } from '../game/types'

export function WheelView({ wheel, state, elapsed = 0, reduced = false, showResult = false, main = false, onSelect, selectedPosition = null, disabled = false, editor = false, recentPosition=false, dropTarget=false, valueMode, onToggleValues, onAnimationProblem }: {
  dropTarget?:boolean; valueMode?:SlotValueMode; onToggleValues?:()=>void
  onAnimationProblem?: (wheelId: string, failed: boolean) => void
  wheel: WheelInstance; state: GameState; elapsed?: number; reduced?: boolean; showResult?: boolean; main?: boolean
  onSelect?: (position: number) => void; selectedPosition?: number | null; disabled?: boolean; editor?: boolean; recentPosition?:boolean
}) {
  const { formatMultiplier, formatNumber, formatCurrency, formatTraceValue, options } = useFormatting()
  const display=useSlotDisplay(state),index=useOwnershipIndex(state)
  const sectorId=useId(),hoverOverlay=useRef<SVGUseElement>(null)
  const showHover=(index:number)=>{hoverOverlay.current?.setAttribute('href','#'+sectorId+'-'+index)}
  const hideHover=()=>hoverOverlay.current?.removeAttribute('href')
  const rotating = useRef<SVGGElement>(null), frame = wheelDefinition(wheel)
  const pending = state.pending, landing = pending?.landings.find(l => l.wheelId === wheel.id)
  const isEditor = editor || !!onSelect
  const from=landing?.from,travel=landing?.travel,duration=pending?.durationMs,acceptedId=pending?.id
  const animationElapsed=useEffectEvent(()=>elapsed)
  useEffect(() => {
    if (!rotating.current || from===undefined || travel===undefined || duration===undefined || reduced || isEditor) return
    return startWheelAnimation(rotating.current,from,travel,duration,animationElapsed(),failed=>onAnimationProblem?.(wheel.id,failed))
  }, [from,travel,duration,acceptedId,reduced,isEditor,wheel.id,onAnimationProblem])
  const last = !pending && state.last?.landings.find(l => l.wheelId === wheel.id)
  const oldGeometry=landing??(last||null)
  const shownSlots=useMemo(()=>!isEditor&&oldGeometry&&oldGeometry.positionCount===1&&wheel.slots.length!==1?[oldGeometry.slotId]:wheel.slots,[isEditor,oldGeometry,wheel.slots])
  const candidate=landing??(shownSlots!==wheel.slots?oldGeometry:null)
  const sectors=useMemo(()=>shownSlots.map(id=>{
    if(id===null)return {label:'',title:'Empty',effect:null,color:null}
    const accepted=candidate?.slotId===id?candidate:null,slot=index.slots.get(id)
    const effect=accepted?.effect??slotDefinition(slot!).effect
    const value=isEditor?display.value(id,wheel.id):accepted?.value??display.value(id,wheel.id)
    const label=effect.type==='multiply'?formatMultiplier(value,wheelLabelOptions(value)):(effect.type==='add'?'+':'')+formatNumber(value,wheelLabelOptions(value))
    const title=accepted&&!isEditor?shownSlots!==wheel.slots?formatTraceValue(accepted.calculation,{display:'exact'}):slotTextForEffect(accepted.effect!,accepted.value,{...options,display:'exact'}):display.text(id,wheel.id,{display:'exact'})
    return {label,title,effect,color:slot?.color??(oldGeometry?.slotId===id?oldGeometry.slotColor:null)}
  }),[shownSlots,wheel.slots,candidate,index,isEditor,display,wheel.id,formatMultiplier,formatNumber,formatTraceValue,options,oldGeometry])
  const labels=sectors.map(sector=>sector.label),count=shownSlots.length
  const geometry=useMemo(()=>Array.from({length:count},(_,index)=>{const center=(index+.5)*360/count;return {index,center,position:point(center,100),markPosition:point(center,58),path:count===1?'':wedge(index,count)}}),[count])
  const ordered=useMemo(()=>[...geometry].sort((a,b)=>Number(a.index===selectedPosition)-Number(b.index===selectedPosition)),[geometry,selectedPosition])
  const displayedAngle = isEditor ? 0 : landing ? reduced ? landing.to : landing.from : wheel.angle
  return <figure data-build-wheel={dropTarget?wheel.id:undefined} className={'wheel-figure ' + (main ? 'main-wheel' : 'support-wheel') + (isEditor ? ' editor-wheel' : '')} style={{ '--wheel-color': frame.color } as CSSProperties}>
    <figcaption>{wheel.name}</figcaption>
    <div className="wheel-stage"><svg onPointerLeave={isEditor?hideHover:undefined} viewBox="0 0 300 310" role={onSelect ? 'group' : 'img'} aria-label={wheel.name + ': ' + labels.map(v => v || 'Empty').join(', ') + (pending && !isEditor ? '. Spinning.' : last ? '. Last result: ' + (last.operation === 'none' ? 'Empty.' : formatNumber(last.value, { display: 'exact' }) + '.') : main ? '. Spin!' : '.')}>
      <title>{wheel.name + ': ' + sectors.map(sector=>sector.title).join(', ')}</title>
      <circle cx="150" cy="150" r="142" className="wheel-rim" />
      <g ref={rotating} style={{ transformOrigin: '150px 150px', transform: 'rotate(' + displayedAngle + 'deg)' }}>
        {ordered.map(({index,center,position,markPosition,path})=>{
          const id=shownSlots[index],sector=sectors[index],mark=slotTypeMark(sector.effect),color=sector.color
          const slotStyle = { '--slot-color': color ? SLOT_COLORS[color] : SLOT_COLORS.gray, '--slot-ink': color === 'black' ? '#f4eee2' : '#382e23' } as CSSProperties
          const chosen = selectedPosition === index && !!onSelect
          return <g key={index} id={sectorId+'-'+index} data-build-position={dropTarget?index:undefined} data-build-slot={dropTarget&&onSelect&&id?id:undefined} style={slotStyle} role={onSelect ? 'button' : undefined} tabIndex={onSelect ? 0 : undefined} aria-label={onSelect ? 'Select position ' + (index + 1) + ': ' + (id ? labels[index] : 'Empty') : undefined} aria-pressed={onSelect ? chosen : undefined} aria-disabled={onSelect ? disabled : undefined} className={onSelect ? 'wheel-position' : undefined}
            onPointerEnter={isEditor?()=>showHover(index):undefined} onFocus={isEditor?()=>showHover(index):undefined} onBlur={isEditor?hideHover:undefined}
            onClick={onSelect ? () => { if (!disabled) onSelect(index) } : undefined}
            onKeyDown={onSelect ? e => { if ((e.key === 'Enter' || e.key === ' ') && !disabled) { e.preventDefault(); e.stopPropagation(); onSelect(index) } } : undefined}>
            {shownSlots.length === 1 ? <circle cx="150" cy="150" r="138" className={'wheel-slot ' + (id === null ? 'empty-position' : '') + (chosen ? ' chosen-position'+(recentPosition?' last-selected-position':'') : '')} /> : <path d={path} className={'wheel-slot' + (id === null ? ' empty-position' : '') + (chosen ? ' chosen-position'+(recentPosition?' last-selected-position':'') : '')} />}
            {mark&&<text x={markPosition.x} y={markPosition.y} textAnchor="middle" dominantBaseline="middle" transform={isEditor?undefined:'rotate('+center+', '+markPosition.x+', '+markPosition.y+')'} className="wheel-slot-mark" data-slot-mark={mark} aria-hidden="true">{mark}</text>}
            {(id !== null || onSelect) && <text x={position.x} y={position.y} textAnchor="middle" dominantBaseline="middle" transform={isEditor ? undefined : 'rotate(' + center + ', ' + position.x + ', ' + position.y + ')'} className={'slot-label ' + (id === null ? 'empty-label' : '')}>{id === null ? '—' : labels[index]}</text>}
          </g>
        })}
        {isEditor&&selectedPosition!==null&&<use className="wheel-sector-overlay" href={'#'+sectorId+'-'+selectedPosition} aria-hidden="true" focusable="false" tabIndex={-1}/>}
        {isEditor&&<use ref={hoverOverlay} data-build-hover-overlay={dropTarget?'true':undefined} className="wheel-sector-overlay" aria-hidden="true" focusable="false" tabIndex={-1}/>}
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
