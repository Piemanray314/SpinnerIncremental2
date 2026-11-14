import {factorCalculation} from '../presentation/factorCalculation'
import { useFormatting } from './useFormatting'
import { Fragment, useState,useMemo,memo } from 'react'
import type { ReactNode } from 'react'
import { breakdownOptions, rewardOptions } from '../presentation/numbers'
import { slotSummary } from '../presentation/compactCalculation'
import { symbol } from '../presentation/calculations'
import { categoryOf, isNeutral, selectedTrace, traceIndex, visibleTrace } from '../game/explanation'
import type { TraceSelection } from '../game/explanation'
import { TERMS } from '../game/terms'
import type { Spin, Trace } from '../game/types'

const names = { base: 'Base', flat: 'Flat', upgrades: 'Upgrades', effect: 'Effect', global: 'Global', travel: 'Wheel Travel', reward: 'Resources', literal: 'Value', expression: 'Effect' }
function BreakdownView({ spin }: { spin: Spin | null }) {
  const { formatMultiplier, formatNumber, formatCurrency, formatTraceValue } = useFormatting()
  const [selected, setSelected] = useState<(TraceSelection & { aggregate?: 'upgrades' }) | null>(null)
  const index=useMemo(()=>spin?traceIndex(spin):null,[spin]),selectedKey=JSON.stringify(selected)
  if (!spin) return <section className="breakdown"><h2>Spin Breakdown:</h2><p>Your next result will appear here.</p></section>
  const formulas=new Map<Trace,Trace|null>()
  const formulaFor=(trace:Trace)=>{if(!formulas.has(trace))formulas.set(trace,factorCalculation(spin,trace));return formulas.get(trace)!}
  const heading = (trace: Trace) => {
    const landing = index!.source(trace.source)
    return landing ? landing.wheelName + ': ' + names[categoryOf(trace)] : trace.term==='literal'?trace.label:TERMS[trace.term].label
  }
  const term = (trace: Trace, scale?: string) => {
    const key = { ...index!.selection(trace), ...(scale === undefined ? {} : { aggregate: 'upgrades' as const }) }, same = JSON.stringify(key) === selectedKey
    const landing = index!.source(trace.source)
    const value = scale ?? trace.value, label = scale === undefined ? heading(trace) : (landing?.wheelName ?? '') + ': Upgrades'
    return <button className="term" aria-expanded={same} aria-controls="spin-detail" aria-label={'Expand ' + label} title={scale === undefined ? formatTraceValue(trace, { display: 'exact' }) : formatMultiplier(scale, { display: 'exact' })} aria-description={scale === undefined ? formatTraceValue(trace, { display: 'exact' }) : formatMultiplier(scale, { display: 'exact' })} onClick={() => setSelected(same ? null : key)} style={{ color: landing ? 'color-mix(in srgb, ' + landing.wheelColor + ' 60%, #203226)' : undefined }}>{formatNumber(value, breakdownOptions(value))}</button>
  }
  // Walk the accepted AST. Compact slot summaries check exact recomposition;
  // support/global boundaries and expanded binary grouping remain unchanged.
  const render = (raw: Trace, expanded = false): ReactNode => {
    if (!expanded && (raw.term === 'resource.compression' || raw.term === 'resource.trueProduction')) return term(raw)
    if (!expanded && raw.term === 'resource.contribution') {
      const landing = spin.landings.find(l => l.slotId === raw.source)
      return <span data-source-wheel={landing?.wheelId}>{renderExpression(raw, expanded)}</span>
    }
    const support = raw.target === 'slot' && spin.landings.some((l, i) => i > 0 && l.slotId === raw.source)
    if (!expanded && (raw.target === 'global' || raw.term === 'travel.rotations' || support)) return term(raw)
    if (!expanded && raw.target === 'slot' && raw.term === 'slot.scaleStep') {
      const summary = slotSummary(raw)
      if (!summary.equivalent) return term(raw)
      return summary.scale === '1' ? term(summary.base) : <span>({term(summary.base)} × {term(raw, summary.scale)})</span>
    }
    if (!expanded && raw.term === 'slot.flatStep') return term(raw)
    return renderExpression(raw, expanded)
  }
  const renderExpression = (raw: Trace, expanded: boolean): ReactNode => {
    const trace = visibleTrace(raw, child => !expanded && child !== raw && child.term === 'resource.contribution')
    if (trace !== raw) return render(trace, expanded)
    if(trace.op==='log')return <span>log<sub>{render(trace.children[1],expanded)}</sub>({render(trace.children[0],expanded)})</span>
    if (trace.op === 'value') {const formula=expanded&&formulaFor(trace);return formula?renderExpression(formula,true):expanded?formatNumber(trace.value, breakdownOptions(trace.value)):term(trace)}
    return <span>({trace.children.map((child, index) => <span key={index}>{index > 0 && ' ' + symbol[trace.op] + ' '}{render(child, expanded)}</span>)})</span>
  }
  const detail = selected && selectedTrace(spin, selected)
  const summary = detail && selected?.aggregate === 'upgrades' ? slotSummary(detail) : null
  const detailValue = (trace: Trace) => (categoryOf(trace) === 'flat' ? '+' : '') + formatTraceValue(trace, breakdownOptions(trace.value))
  const operands=(raw:Trace):ReactNode=>{
    const trace=visibleTrace(raw),children=formulaFor(trace)?.children??trace.children
    const landing=index!.source(trace.source)
    return <li>{landing?landing.wheelName+': ':''}{trace.term==='literal'?trace.label:TERMS[trace.term].label}: {detailValue(trace)}{children.length>0&&<ul>{children.map((child,i)=><Fragment key={i}>{operands(child)}</Fragment>)}</ul>}</li>
  }
  return <section className="breakdown"><h2>Spin Breakdown:</h2>
    <div className="expression" data-testid="pie-expression">{render(spin.pies)} = <strong title={formatTraceValue(spin.pies, { display: 'exact' })}>{formatCurrency(spin.pies.value, 'pies', rewardOptions(spin.pies.value))}</strong></div>
    <div className="legend">{spin.landings.filter(l => l.operation !== 'none' && (l.operation !== 'add' || l.value !== '0') && (l.operation !== 'multiply' || l.value !== '1')).map(l => <span key={l.wheelId} style={{ color: 'color-mix(in srgb, ' + l.wheelColor + ' 60%, #203226)' }}>{l.wheelName}: {l.operation === 'multiply' ? formatMultiplier(l.value, breakdownOptions(l.value)) : '+' + formatNumber(l.value, breakdownOptions(l.value))}{l.critical.hits ? ' / Critical ' + formatMultiplier(l.critical.calculation.value, breakdownOptions(l.critical.calculation.value)) : ''}</span>)}</div>
    <div className="expression" data-testid="rotation-expression">{render(spin.rotations)} = <strong title={formatTraceValue(spin.rotations, { display: 'exact' })}>{formatCurrency(spin.rotations.value, 'rotations', rewardOptions(spin.rotations.value))}</strong></div>
    {spin.scraps&&spin.scraps.value!=='0'&&<div className="expression" data-testid="scrap-expression">{render(spin.scraps)} = <strong title={formatTraceValue(spin.scraps,{display:'exact'})}>{formatCurrency(spin.scraps.value,'scraps',rewardOptions(spin.scraps.value))}</strong></div>}
    {selected && <div id="spin-detail" className="trace-detail" aria-live="polite" data-testid="spin-detail">{detail ? <><h3>{summary ? 'Upgrades' : heading(detail)}</h3>{summary ? <><p>{summary.factors.map((factor, i) => <span key={factor.term}>{i > 0 && ' × '}{render(factor, true)}</span>)} = {formatMultiplier(summary.scale, breakdownOptions(summary.scale))}</p><ul>{summary.factors.map(factor => <Fragment key={factor.term}>{operands(factor)}</Fragment>)}</ul>{!summary.factors.length && <p>None This Spin</p>}</> : isNeutral(detail) ? <p>None This Spin</p> : <><p>{render(detail, true)} = {formatTraceValue(detail, breakdownOptions(detail.value))}</p><ul>{detail.children.length ? detail.children.map((child,i)=><Fragment key={i}>{operands(child)}</Fragment>) : operands(detail)}</ul></>}</> : <p>None This Spin</p>}<button onClick={() => setSelected(null)}>Close Details</button></div>}
  </section>
}
export const Breakdown=memo(BreakdownView)
