import {FEED_UNLOCK} from '../game/featureGates'
import {SAVE_LIMITS} from '../game/limits'
import {boundaryTimer} from './boundaryTimer'
import {UPGRADE} from '../content/upgradeIds'
import {useEffect,useState,useMemo} from 'react'
import type {View} from '../runtime/controller'
import type {WheelchaClaim} from '../game/wheelcha'
import {wheelchaPrice,wheelchaPhase,initialWheelchaResult,applyWheelchaBonus,hitEntries,createRolledWheel} from '../game/wheelcha'
import {rolledValue} from '../game/weightedWheel'
import {canAfford} from '../game/costs'
import {scrapConfirmation,scrapProblem} from '../game/scrapping'
import {formatCosts} from '../presentation/costs'
import {SlotchaWheel} from './SlotchaWheel'
import {ScrapDialog} from './ScrapDialog'
import {useFormatting} from './useFormatting'
const bonusLabels={fewer:'−1 Slot',capacity:'+2 Capacity',purity:'+1 Purity',quality:'+1 Quality',critical:'+10% Crit',more:'+1 Slot'}
const idleClock=()=>0
export function Wheelcha({view,elapsed,reduced,rollWheel,chooseWheel,claimAndOpen}:{view:View;elapsed?:()=>number;reduced:boolean;rollWheel?:()=>void;chooseWheel?:(request:WheelchaClaim)=>void;claimAndOpen?:(destination:'Inventory'|'Build',request:WheelchaClaim)=>void}){
 const state=view.state!,pending=state.wheelcha.pending,offer=state.wheelcha.offer,{options,formatNumber,formatPercentage}=useFormatting()
 const [,setPhase]=useState(-1),[scrapping,setScrapping]=useState<WheelchaClaim|null>(null)
 const clock=elapsed??idleClock,phase=pending?wheelchaPhase(pending,clock()):null
 useEffect(()=>{if(!pending)return;return boundaryTimer(()=>{
  const time=clock(),p=wheelchaPhase(pending,time),key=p.index*2+Number(p.holding)+Number(p.finished)
  setPhase(previous=>previous===key?previous:key)
  return p.finished?null:p.start+(p.holding?pending.stageMs+pending.pauseMs:pending.stageMs)-time
 })},[pending,clock])
 const stacking=state.upgrades[UPGRADE.stackingTheWheel],winning=state.upgrades[UPGRADE.winningFormula]
 const idle=useMemo(()=>({entries:hitEntries(0,stacking,winning),index:0,from:0,travel:0,to:0}),[stacking,winning])
 const stage=pending?pending.stages[phase!.index]:offer?offer.stages[offer.stages.length-1]:null,draw=stage?.roll??idle
 const phaseIndex=phase?.index??0,holding=phase?.holding??false
 const previewPlan=useMemo(()=>{
  let stats=initialWheelchaResult(pending?.result.color??'brown');const results=[stats]
  for(const stage of pending?.stages??[]){if(stage.kind==='bonus')stats=applyWheelchaBonus(stats,rolledValue(stage.roll));results.push(stats)}
  return results
 },[pending])
 const preview=offer?.result??previewPlan[phaseIndex+Number(holding)]

 const totalWeight=draw.entries.reduce((sum,e)=>sum+e.weight,0)
 const labels=useMemo(()=>draw.entries.map(e=>e.value==='red'?'No Change':e.value==='green'?'Hit!!':bonusLabels[e.value as keyof typeof bonusLabels]),[draw.entries])
 const disabled=view.mode!=='active'||view.busy||!!state.prestige.animation||state.prestige.feeds<FEED_UNLOCK.wheelcha
 const price=wheelchaPrice(state.wheelcha.accepted),request=offer?{id:offer.id,startedAt:offer.startedAt}:null
 const {slots,wheels,inventory,loadout,upgrades}=state,feeds=state.prestige.feeds
 const scrapPreview=useMemo(()=>{if(!offer)return null;const wheel=createRolledWheel('wheelcha-preview',offer),claimed={slots,wheels:[...wheels,wheel],inventory,loadout,upgrades,prestige:{feeds}};return {warning:scrapConfirmation(claimed,'wheel',wheel.id),problem:scrapProblem(claimed,'wheel',wheel.id)}},[slots,wheels,inventory,loadout,upgrades,feeds,offer])
 const changed=!!scrapping&&(!offer||scrapping.id!==offer.id||scrapping.startedAt!==offer.startedAt||scrapping.confirmedCount!==state.wheels.length+1)
 const requestScrap=()=>{if(!request||!scrapPreview||scrapPreview.problem)return;const scrap={...request,scrap:true,confirmedCount:state.wheels.length+1};if(state.confirmScrapping)setScrapping(scrap);else chooseWheel?.(scrap)}
 return <><div className="slotcha-layout"><div className="slotcha-machine"><h2>{stage?.kind==='bonus'?'Wheel Bonus':'Hit Chance'}</h2><div className="slotcha-wheel-stage"><SlotchaWheel roll={draw} labels={labels} stageStart={phase?.holding?-1:phase?.start??-1} elapsed={clock} reduced={reduced} colors={stage?.kind==='bonus'?['#d0a27e','#8fa98a','#91aab6','#aa97af','#d7c389','#eee8dc']:['#e3b8b1','#a8d3aa']}/></div><div className="wheelcha-legend" aria-label="Wheel outcomes">{draw.entries.map((entry,i)=><span key={entry.value}>{labels[i]}: {formatPercentage(entry.weight/totalWeight*100)}</span>)}</div>
 {offer?<><div className="slotcha-choice"><button disabled={disabled||!claimAndOpen} onClick={()=>claimAndOpen?.('Inventory',request!)}>Claim and Upgrade</button><button disabled={disabled||!claimAndOpen} onClick={()=>claimAndOpen?.('Build',request!)}>Claim and Equip</button></div><div className="slotcha-choice"><button disabled={disabled||!chooseWheel} onClick={()=>chooseWheel?.(request!)}>Claim</button><button disabled={disabled||!chooseWheel||!!scrapPreview?.problem} onClick={requestScrap}>Claim and scrap</button></div></>:<button className="slotcha-purchase" disabled={disabled||!!pending||state.wheels.length>=SAVE_LIMITS.wheels||!rollWheel||!canAfford(state,price)} onClick={rollWheel}>{pending?'Rolling…':state.wheels.length>=SAVE_LIMITS.wheels?'Inventory Full':'Purchase Wheel: '+formatCosts(price,options)}</button>}
 </div><aside className="slotcha-details" aria-label="Wheel Roll Results"><dl>{[['Type','Support'],['Color',offer?preview.color[0].toUpperCase()+preview.color.slice(1):'—'],['Slots',formatNumber(preview.positions)],['Base Capacity',formatNumber(preview.baseCapacity)],['Quality',formatNumber(preview.quality)],['Purity',formatNumber(preview.purity)],['Base Critical Chance',formatPercentage(preview.baseCriticalChance)]].map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl><p role="status">{pending?phase!.finished?'Saving Your Result…':phase!.holding?'Landed: '+labels[draw.index]:'Rolling '+(stage?.kind==='bonus'?'Wheel Bonus':'Hit Chance'):offer?'Claim your wheel.':'Roll a New Support Wheel'}</p></aside></div>
 {scrapping&&scrapPreview&&<ScrapDialog names={['Basic Support']} warning={scrapPreview.warning} problem={changed?'The wheel result or collection changed. Review it again.':scrapPreview.problem} disabled={disabled} cancel={()=>setScrapping(null)} confirm={()=>{if(!changed&&!disabled){chooseWheel?.(scrapping);setScrapping(null)}}}/>}</>
}
