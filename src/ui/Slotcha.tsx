import {slotchaInputs,slotchaTypes} from '../game/slotchaRules'
import {UPGRADE} from '../content/upgradeIds'
import { GuideBadge } from './GuideBadge'
import {canAfford} from '../game/costs'
import {priceCosts} from '../game/prices'
import {slotchaPrice,slotchaRerollPrice} from '../game/slotchaPricing'
import {createRolledSlot} from '../game/slotcha'
import {slotchaGiftFits} from '../game/slotchaGift'
import type {Action} from '../game/types'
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
export function Slotcha({ view, elapsed, rollSlot, reduced, chooseSlot, action }: { view: View; elapsed: () => number; rollSlot: () => void; reduced: boolean; chooseSlot?:(choice:'claim'|'reroll')=>void; action?:(action:Action)=>void }) {
  const state = view.state!, pending = state.slotcha.pending, offer=state.slotcha.offer
  const { formatNumber, slotText, options } = useFormatting()
  const [clock,setClock]=useState({id:0,segment:0,remaining:0})
  const [preview,setPreview]=useState({key:'',stage:3})
  const resultKey=offer?[offer.id,offer.startedAt,(offer.version===4||offer.version===5||offer.version===6)?offer.attempt:0].join(':'):''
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
  const stage=phase?.stage??(offer&&preview.key===resultKey?preview.stage:offer?3:0),result=pending??offer
  const draw=result?[result.type,result.quality,result.purity,result.base][stage]:{...idle,entries:slotchaTypes(slotchaInputs(state.upgrades))}
  const last=offer?createRolledSlot('preview',offer):state.slots.find(slot=>slot.id===state.slotcha.lastSlotId)
  const lastKind=last && Object.entries(SLOTCHA_DEFINITIONS).find(([,id])=>id===last.definitionId)?.[0] as keyof typeof SLOTCHA_NAMES | undefined
  const labels=draw.entries.map(e=>stage===0 || !pending && !offer ? SLOTCHA_NAMES[e.value as keyof typeof SLOTCHA_NAMES] : formatNumber(e.value,EFFECT_FORMAT))
  const values = pending ? [SLOTCHA_NAMES[rolledValue(pending.type)],formatNumber(rolledValue(pending.quality)),formatNumber(rolledValue(pending.purity)),formatNumber(rolledValue(pending.base),EFFECT_FORMAT)] : last && lastKind ? [SLOTCHA_NAMES[lastKind],formatNumber(last.quality),formatNumber(last.purity),formatNumber(last.baseValue,EFFECT_FORMAT)] : ['—','—','—','—']
  const price=slotchaPrice(state.slotcha.accepted,state.upgrades[UPGRADE.bargain]),affordable=canAfford(state,priceCosts(price))
  const remaining=clock.remaining, full=state.slots.length>=256
  const rerollPrice=(offer?.version===4||offer?.version===5||offer?.version===6)?slotchaRerollPrice(offer.attempt):null
  const disabled=view.mode!=='active'||view.busy
  return <section className="screen slotcha-screen" aria-label="Slotcha"><div className="screen-heading"><h1>Slotcha</h1></div><div className="slotcha-layout">
    <div className="slotcha-machine"><h2>{result ? names[stage] : 'Slot Type'}</h2>{remaining > 0 && !pending ? <div className="slotcha-countdown" role="timer">{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</div> : <div className="slotcha-wheel-stage"><SlotchaWheel roll={draw} labels={labels} stageStart={phase?.start ?? -1} elapsed={elapsed} reduced={reduced} colors={stage===0 ? ['#d2b895','#bbbdb5','#86b198','#8eb3c9'] : undefined} />{offer&&<><button className="slotcha-preview-arrow previous" aria-label="Previous Wheel Result" disabled={stage===0} onClick={()=>setPreview({key:resultKey,stage:stage-1})}>←</button><button className="slotcha-preview-arrow next" aria-label="Next Wheel Result" disabled={stage===3} onClick={()=>setPreview({key:resultKey,stage:stage+1})}>→</button></>}</div>}
      {offer ? <div className="slotcha-choice"><button disabled={disabled} onClick={()=>chooseSlot?.('claim')}>Claim</button><button disabled={disabled||!rerollPrice||!canAfford(state,priceCosts(rerollPrice))} onClick={()=>chooseSlot?.('reroll')}>Reroll? {rerollPrice&&formatCosts(rerollPrice,options)}</button></div> : <button className="slotcha-purchase" disabled={disabled || !!pending || remaining>0 || full || !affordable} onClick={rollSlot}>{pending ? 'Rolling…' : full ? 'Inventory Full' : 'Purchase Slot: '+formatCosts(price,options)}<GuideBadge state={state} target="slotcha:purchase" /></button>}
      {!state.slotcha.giftGranted&&<div className="slotcha-gift"><p>Your four starter slots are waiting. Make room for four slots.</p><button disabled={disabled||!slotchaGiftFits(state)} onClick={()=>action?.({type:'claim-slotcha-gift'})}>Claim Starter Slots</button></div>}
      <LocalDevPanel view={view} mode="slotcha" />
    </div>
    <aside className="slotcha-details" aria-label="Slot Roll Results"><dl>{names.map((name,i)=><div key={name} className={pending && stage===i ? 'current-parameter' : ''}><dt>{name}</dt><dd data-testid={'slotcha-result-'+i}>{pending && phase!.completed<=i ? '—' : values[i]}</dd></div>)}</dl><p className="slotcha-status" role="status">{pending ? phase!.finished ? 'Saving Your Result…' : (phase!.holding?'Landed: ':'Rolling ')+names[stage]+' ('+(stage+1)+'/4)' : offer ? 'Unclaimed: '+last!.name : last ? 'Added to Inventory: '+last.name : 'Roll a New Slot'}</p>{!pending && last && <p>{slotText(offer?{...state,slots:[...state.slots,last]}:state,last.id)}</p>}<p className="slotcha-testing">First Roll Free / No Cooldown While Testing</p></aside>
  </div></section>
}
