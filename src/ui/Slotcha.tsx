import {FEED_UNLOCK} from '../game/featureGates'
import {SAVE_LIMITS} from '../game/limits'
import {boundaryTimer} from './boundaryTimer'
import {Wheelcha} from './Wheelcha'
import type {WheelchaClaim} from '../game/wheelcha'
import {LowSlotRecovery} from './LowSlotRecovery'
import {hasSlotchaChoices} from '../game/slotchaTypes'
import {screenUnlocked} from '../game/guide'
import {devLocal} from '../runtime/environment'
import {slotchaPrice,freeSlotchaRemaining,slotchaHasCooldown} from '../game/slotchaPricing'
import {muffinSlotchaTypes} from '../game/slotchaRules'
import {UPGRADE} from '../content/upgradeIds'
import { GuideBadge } from './GuideBadge'
import {canAfford} from '../game/costs'
import {priceCosts} from '../game/prices'
import {slotchaRerollPrice} from '../game/slotchaPricing'
import {createRolledSlot} from '../game/slotcha'
import type {SlotchaChoice,SlotchaScrapRequest} from '../game/slotchaChoice'
import {scrapConfirmation,scrapProblem} from '../game/scrapping'
import type {ScrapWarning} from '../game/scrapping'
import {ScrapDialog} from './ScrapDialog'
import {slotchaGiftFits} from '../game/slotchaGift'
import type {Action} from '../game/types'
import { useEffect, useState, useMemo } from 'react'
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
function SlotchaContent({ view, elapsed, rollSlot, instantRollSlot, reduced, chooseSlot, action, claimAndOpen }: { view: View; elapsed: () => number; rollSlot: () => void; instantRollSlot?:()=>void; reduced: boolean; chooseSlot?:(choice:SlotchaChoice,scrap?:SlotchaScrapRequest)=>void; action?:(action:Action)=>void;claimAndOpen?:(destination:'Inventory'|'Build')=>void }) {
  const state = view.state!, pending = state.slotcha.pending, offer=state.slotcha.offer
  const { formatNumber, options } = useFormatting()
  const [clock,setClock]=useState(()=>({id:0,segment:0,remaining:Math.max(0,Math.ceil((state.slotcha.readyAt-Date.now())/1000))}))
  const [preview,setPreview]=useState({key:'',stage:3})
  const [scrapping,setScrapping]=useState<{key:string;name:string;warning:ScrapWarning;request:SlotchaScrapRequest}|null>(null)
  const resultKey=offer?[offer.id,offer.startedAt,hasSlotchaChoices(offer)?offer.attempt:0].join(':'):''
  // A render on navigation seeks the accepted clock; rAF updates only boundaries.
  const phase=pending?slotchaPhase(pending,elapsed()):null
  useEffect(()=>{
    return boundaryTimer(()=>{
      const time=elapsed(),phase=pending?slotchaPhase(pending,time):null
      const segment=phase?phase.stage*2+Number(phase.holding)+Number(phase.finished):0
      const remaining=Math.max(0,Math.ceil((state.slotcha.readyAt-Date.now())/1000))
      setClock(previous=>previous.id===(pending?.id??0)&&previous.segment===segment&&previous.remaining===remaining?previous:{id:pending?.id??0,segment,remaining})
      if(pending&&!phase!.finished)return phase!.start+(phase!.holding?pending.stageMs+(pending.version===1?0:pending.pauseMs):pending.stageMs)-time
      return remaining>0?state.slotcha.readyAt-Date.now()-(remaining-1)*1000:null
    })
  },[pending,state.slotcha.readyAt,elapsed])
  const scraps=state.upgrades[UPGRADE.slottingForScraps]>0,fairness=state.upgrades[UPGRADE.fairnessMuffin]>0
  const idleDraw=useMemo(()=>({...idle,entries:muffinSlotchaTypes({scrapsUnlocked:scraps,fairness})}),[scraps,fairness])
  const offered=useMemo(()=>offer?createRolledSlot('preview',offer):null,[offer])
  const {slots,wheels,inventory,loadout,upgrades}=state,feeds=state.prestige.feeds
 const scrapPreview=useMemo(()=>{
    if(!offered)return null
    const claimed={slots:[...slots,offered],wheels,inventory:[...inventory,offered.id],loadout,upgrades,prestige:{feeds}}
    return {warning:scrapConfirmation(claimed,'slot',offered.id),problem:scrapProblem(claimed,'slot',offered.id)}
  },[slots,wheels,inventory,loadout,upgrades,feeds,offered])
  const stage=phase?.stage??(offer&&preview.key===resultKey?preview.stage:offer?3:0),result=pending??offer
  const draw=result?[result.type,result.quality,result.purity,result.base][stage]:idleDraw
  const last=offer?offered:state.slots.find(slot=>slot.id===state.slotcha.lastSlotId)
  const lastKind=last && Object.entries(SLOTCHA_DEFINITIONS).find(([,id])=>id===last.definitionId)?.[0] as keyof typeof SLOTCHA_NAMES | undefined
  const labels=useMemo(()=>draw.entries.map(e=>stage===0 || !pending && !offer ? SLOTCHA_NAMES[e.value as keyof typeof SLOTCHA_NAMES] : formatNumber(e.value,EFFECT_FORMAT)),[draw.entries,stage,pending,offer,formatNumber])
  const values = useMemo(()=>pending ? [SLOTCHA_NAMES[rolledValue(pending.type)],formatNumber(rolledValue(pending.quality)),formatNumber(rolledValue(pending.purity)),formatNumber(rolledValue(pending.base),EFFECT_FORMAT)] : last && lastKind ? [SLOTCHA_NAMES[lastKind],formatNumber(last.quality),formatNumber(last.purity),formatNumber(last.baseValue,EFFECT_FORMAT)] : ['—','—','—','—'],[pending,last,lastKind,formatNumber])
  const freeRemaining=freeSlotchaRemaining(state),priceIndex=freeRemaining>0?0:state.slotcha.paidAttempts+1,bargain=state.upgrades[UPGRADE.bargain]
  const price=useMemo(()=>slotchaPrice(priceIndex,bargain),[priceIndex,bargain]),affordable=canAfford(state,priceCosts(price))
  const remaining=devLocal||!slotchaHasCooldown(state)?0:clock.remaining, full=state.slots.length>=SAVE_LIMITS.slots
  const rerollPrice=hasSlotchaChoices(offer)?slotchaRerollPrice(offer.attempt):null
  const disabled=view.mode!=='active'||!!state.prestige.animation||!state.upgrades[UPGRADE.spinningForSlots]
  const confirmProblem=scrapping?(scrapping.key!==resultKey?'The slot roll changed. Review the result again.':scrapPreview?.problem??(scrapPreview?.warning.count!==scrapping.warning.count?'Your collection changed. Review the result again.':null)):null
  const requestScrap=()=>{
    if(disabled||view.busy||!hasSlotchaChoices(offer)||!offered||!scrapPreview||scrapPreview.problem)return
    const request={offerId:offer.id,attempt:offer.attempt,startedAt:offer.startedAt}
    if(state.confirmScrapping)setScrapping({key:resultKey,name:offered.name,warning:scrapPreview.warning,request})
    else chooseSlot?.('scrap',request)
  }
  return <>{!state.upgrades[UPGRADE.spinningForSlots]&&<p>Unlock Spinning for Slots to purchase slots in this feed.</p>}<div className="slotcha-layout">
    <div className="slotcha-machine"><h2>{result ? names[stage] : 'Slot Type'}</h2>{remaining > 0 && !pending ? <div className="slotcha-countdown" role="timer">{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</div> : <div className="slotcha-wheel-stage"><SlotchaWheel roll={draw} labels={labels} stageStart={phase?.start ?? -1} elapsed={elapsed} reduced={reduced} colors={stage===0 ? ['#d2b895','#bbbdb5','#86b198','#8eb3c9'] : undefined} />{offer&&<><button className="slotcha-preview-arrow previous" aria-label="Previous Wheel Result" disabled={stage===0} onClick={()=>setPreview({key:resultKey,stage:stage-1})}>←</button><button className="slotcha-preview-arrow next" aria-label="Next Wheel Result" disabled={stage===3} onClick={()=>setPreview({key:resultKey,stage:stage+1})}>→</button></>}</div>}
      {offer ? <><div className="slotcha-choice"><button style={{gridColumn:'1 / -1'}} disabled={disabled||view.busy||!chooseSlot} onClick={()=>chooseSlot?.('claim')}>Claim</button></div><div className="slotcha-choice"><button disabled={disabled||view.busy||!claimAndOpen} onClick={()=>claimAndOpen?.('Inventory')}>Claim and Upgrade</button><button disabled={disabled||view.busy||!claimAndOpen} onClick={()=>claimAndOpen?.('Build')}>Claim and Equip</button></div><div className="slotcha-choice"><button disabled={disabled||view.busy||!chooseSlot||!rerollPrice||!canAfford(state,priceCosts(rerollPrice))} onClick={()=>chooseSlot?.('reroll')}>Reroll? {rerollPrice&&formatCosts(rerollPrice,options)}</button><button disabled={disabled||view.busy||!chooseSlot||!scrapPreview||!!scrapPreview.problem} title={scrapPreview?.problem??undefined} onClick={requestScrap}>Claim and scrap</button></div></> : <><button className="slotcha-purchase" disabled={disabled || view.busy || !!pending || remaining>0 || full || !affordable} onClick={rollSlot}>{pending ? 'Rolling…' : full ? 'Inventory Full' : 'Purchase Slot: '+(price.free?'Free ('+freeRemaining+' left)':formatCosts(price,options))}<GuideBadge state={state} target="slotcha:purchase" /></button>{state.prestige.feeds>=FEED_UNLOCK.instantRoll&&<button className="slotcha-instant" disabled={disabled||!!pending||remaining>0||full||!affordable||!instantRollSlot} onClick={instantRollSlot}>Instant Roll</button>}</>}
      {!state.slotcha.giftGranted&&!!state.upgrades[UPGRADE.spinningForSlots]&&<div className="slotcha-gift"><p>Your four starter slots are waiting. Make room for four slots.</p><button disabled={disabled||!slotchaGiftFits(state)} onClick={()=>action?.({type:'claim-slotcha-gift'})}>Claim Starter Slots</button></div>}
      <LocalDevPanel view={view} mode="slotcha" />
    </div>
    <aside className="slotcha-details" aria-label="Slot Roll Results"><dl>{names.map((name,i)=><div key={name} className={pending && stage===i ? 'current-parameter' : ''}><dt>{name}</dt><dd data-testid={'slotcha-result-'+i}>{pending && phase!.completed<=i ? '—' : values[i]}</dd></div>)}</dl><p className="slotcha-status" role="status">{pending ? phase!.finished ? 'Saving Your Result…' : (phase!.holding?'Landed: ':'Rolling ')+names[stage]+' ('+(stage+1)+'/4)' : offer ? 'Unclaimed: '+last!.name : last ? 'Added to Inventory: '+last.name : 'Roll a New Slot'}</p></aside>
  </div>{scrapping&&<ScrapDialog warning={scrapping.warning} names={[scrapping.name]} problem={confirmProblem} disabled={disabled||view.busy} cancel={()=>setScrapping(null)} confirm={()=>{if(disabled||confirmProblem)return;chooseSlot?.('scrap',{...scrapping.request,confirmedCount:scrapping.warning.count});setScrapping(null)}}/>}</>
}

export function Slotcha({wheelcha=false,toggleMode,wheelElapsed,rollWheel,chooseWheel,claimWheelAndOpen,...props}:Parameters<typeof SlotchaContent>[0]&{wheelcha?:boolean;toggleMode?:()=>void;wheelElapsed?:()=>number;rollWheel?:()=>void;chooseWheel?:(request:WheelchaClaim)=>void;claimWheelAndOpen?:(destination:'Inventory'|'Build',request:WheelchaClaim)=>void}){
 const unlocked=screenUnlocked(props.view.state!,'Wheelcha'),active=unlocked&&wheelcha,name=active?'Wheelcha':'Slotcha'
 return <section className="screen slotcha-screen" aria-label={name}><div className="screen-heading"><h1>{name}</h1></div>{active&&<Wheelcha view={props.view} elapsed={wheelElapsed} rollWheel={rollWheel} chooseWheel={chooseWheel} claimAndOpen={claimWheelAndOpen} reduced={props.reduced}/>}{!active&&<SlotchaContent key={props.view.state!.slotcha.readyAt} {...props} />}{unlocked&&toggleMode&&<div className="slotcha-mode-footer"><button onClick={toggleMode}>Switch to {active?'Slotcha':'Wheelcha'}<GuideBadge state={props.view.state!} target={active?'screen:Slotcha':'screen:Wheelcha'} /></button></div>}{!active&&props.action&&<LowSlotRecovery state={props.view.state!} disabled={props.view.mode!=='active'||props.view.busy||!!props.view.state!.prestige.animation} action={props.action}/>}</section>
}
