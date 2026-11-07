import { GuideBadge } from './GuideBadge'
import {canAfford} from '../game/costs'
import {priceCosts} from '../game/prices'
import {slotchaPrice} from '../game/slotchaPricing'
import { useEffect, useState } from 'react'
import LocalDevPanel from 'virtual:spinner-local-dev'
import type { View } from '../runtime/controller'
import { SLOTCHA_TYPES } from '../content/slotcha'
import { SLOTCHA_NAMES } from '../presentation/slotcha'
import { SLOTCHA_DEFINITIONS } from '../content/slotcha'
import { slotchaPhase } from '../game/slotchaTiming'
import { rolledValue } from '../game/weightedWheel'
import { formatCosts } from '../presentation/costs'
import { EFFECT_FORMAT } from '../presentation/numbers'
import { useFormatting } from './useFormatting'
import { SlotchaWheel } from './SlotchaWheel'
const idle = { entries: SLOTCHA_TYPES.map(e=>({...e})), index:0, from:0, travel:0, to:0 }
const names = ['Slot Type', 'Quality', 'Purity', 'Base Value']
export function Slotcha({ view, elapsed, rollSlot, reduced }: { view: View; elapsed: () => number; rollSlot: () => void; reduced: boolean }) {
  const state = view.state!, pending = state.slotcha.pending
  const { formatNumber, slotText, options } = useFormatting()
  const [clock,setClock]=useState({id:0,segment:0,remaining:0})
  // A render on navigation seeks the accepted clock; rAF updates only boundaries.
  const phase=pending?slotchaPhase(pending,elapsed()):null
  useEffect(()=>{
    let frame=0
    const update=()=>{
      const phase=pending?slotchaPhase(pending,elapsed()):null
      const segment=phase?phase.stage*2+Number(phase.holding)+Number(phase.finished):0
      const remaining=Math.max(0,Math.ceil((state.slotcha.readyAt-Date.now())/1000))
      setClock(previous=>previous.id===(pending?.id??0)&&previous.segment===segment&&previous.remaining===remaining?previous:{id:pending?.id??0,segment,remaining})
      if(pending&&!phase!.finished||remaining>0)frame=requestAnimationFrame(update)
    }
    frame=requestAnimationFrame(update)
    return()=>cancelAnimationFrame(frame)
  },[pending,state.slotcha.readyAt,elapsed])
  const stage=phase?.stage??0,draw=pending?[pending.type,pending.quality,pending.purity,pending.base][stage]:idle
  const last=state.slots.find(slot=>slot.id===state.slotcha.lastSlotId)
  const lastKind=last && Object.entries(SLOTCHA_DEFINITIONS).find(([,id])=>id===last.definitionId)?.[0] as keyof typeof SLOTCHA_NAMES | undefined
  const labels=draw.entries.map(e=>stage===0 || !pending ? SLOTCHA_NAMES[e.value as keyof typeof SLOTCHA_NAMES] : formatNumber(e.value,EFFECT_FORMAT))
  const values = pending ? [SLOTCHA_NAMES[rolledValue(pending.type)],formatNumber(rolledValue(pending.quality)),formatNumber(rolledValue(pending.purity)),formatNumber(rolledValue(pending.base),EFFECT_FORMAT)] : last && lastKind ? [SLOTCHA_NAMES[lastKind],formatNumber(last.quality),formatNumber(last.purity),formatNumber(last.baseValue,EFFECT_FORMAT)] : ['—','—','—','—']
  const price=slotchaPrice(state.slotcha.accepted),affordable=canAfford(state,priceCosts(price))
  const remaining=clock.remaining, full=state.slots.length>=256
  return <section className="screen slotcha-screen" aria-label="Slotcha"><div className="screen-heading"><h1>Slotcha</h1></div><div className="slotcha-layout">
    <div className="slotcha-machine"><h2>{pending ? names[stage] : 'Slot Type'}</h2>{remaining > 0 && !pending ? <div className="slotcha-countdown" role="timer">{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</div> : <SlotchaWheel roll={draw} labels={labels} stageStart={phase?.start ?? -1} elapsed={elapsed} reduced={reduced} colors={!pending || stage===0 ? ['#d2b895','#bbbdb5','#86b198','#8eb3c9'] : undefined} />}
      <button className="slotcha-purchase" disabled={view.mode!=='active' || view.busy || !!pending || remaining>0 || full || !affordable} onClick={rollSlot}>{pending ? 'Rolling…' : full ? 'Inventory Full' : 'Purchase Slot: '+formatCosts(price,options)}<GuideBadge state={state} target="slotcha:purchase" /></button>
      <LocalDevPanel view={view} mode="slotcha" />
    </div>
    <aside className="slotcha-details" aria-label="Slot Roll Results"><dl>{names.map((name,i)=><div key={name} className={pending && stage===i ? 'current-parameter' : ''}><dt>{name}</dt><dd data-testid={'slotcha-result-'+i}>{pending && phase!.completed<=i ? '—' : values[i]}</dd></div>)}</dl><p className="slotcha-status" role="status">{pending ? phase!.finished ? 'Saving Your Slot…' : (phase!.holding?'Landed: ':'Rolling ')+names[stage]+' ('+(stage+1)+'/4)' : last ? 'Added to Inventory: '+last.name : 'Roll a New Slot'}</p>{!pending && last && <p>{slotText(state,last.id)}</p>}<p className="slotcha-testing">First Roll Free / No Cooldown While Testing</p></aside>
  </div></section>
}
