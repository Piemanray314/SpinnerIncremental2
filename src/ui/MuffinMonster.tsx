import {useUiState} from './uiSession'
import {tabNavigation} from './tabNavigation'
import {memo,useMemo,useState} from 'react'
import monster from '../../assets/Muffin Man.png'
import cat from '../../assets/Cat.png'
import {MUFFIN_FLAVORS,FEED_MILESTONES} from '../content/muffins'
import {feedGain,feedProblem,feedMultipliers} from '../game/muffins'
import {decimal} from '../game/numbers'
import {globalCost,quotePurchase} from '../game/costs'
import {upgradeCurrentEffect} from '../presentation/upgradeEffects'
import {useFormatting} from './useFormatting'
import {FeedConfirm} from './FeedConfirm'
import type {Action,GameState,BuyMode} from '../game/types'
const modes:BuyMode[]=[1,10,100,'max']
const tabs=['Feed','Milestones','Flavors','Factory'] as const
function MuffinMonsterScreen({state,disabled,action,feed}:{state:GameState;disabled:boolean;action:(a:Action)=>void;feed:()=>void}){
 const [showCat]=useState(()=>Math.random()<0.01)
 const [mode,setMode]=useUiState('muffinBuyMode',previous=>previous??1)
 const [chosenTab,setTab]=useUiState('muffinTab',previous=>previous??'Feed'),[confirm,setConfirm]=useState(false)
 const tab=((chosenTab==='Milestones'||chosenTab==='Flavors')&&state.prestige.feeds<1||chosenTab==='Factory'&&decimal(state.lifetimeMuffins).lt('1e6'))?'Feed':chosenTab
 const {formatNumber,formatCurrency,options}=useFormatting()
 const unlocked=(name:typeof tab)=>(name==='Flavors'||name==='Milestones')?state.prestige.feeds>=1:name==='Factory'?decimal(state.lifetimeMuffins).gte('1e6'):true
 const gain=tab==='Feed'?feedGain(state):'0',problem=tab==='Feed'?feedProblem(state,gain):null,multipliers=tab==='Feed'?feedMultipliers(state.prestige.feeds):{pies:'1',rotations:'1',muffins:'1'}
 const balance=state.muffins,levelKey=tab==='Flavors'?MUFFIN_FLAVORS.map(f=>state.upgrades[f.id]).join(':'):''
 const quotes=useMemo(()=>{if(tab!=='Flavors')return [];const levels=levelKey.split(':').map(Number);return MUFFIN_FLAVORS.map((f,i)=>quotePurchase({muffins:balance},levels[i],f.maxLevel,mode,x=>globalCost(f.id,x),{monotone:true}))},[tab,mode,balance,levelKey])
 return <section className="screen muffin-screen"><div className="screen-heading"><h1>Muffin Monster</h1><span>{state.prestige.feeds} Feeds</span><button className="buy-mode muffin-buy-mode" onClick={()=>setMode(modes[(modes.indexOf(mode)+1)%modes.length])}>Buy {mode==='max'?'Max':mode}</button></div>
 <div className="shop-tabs-row muffin-tabs-row"><div className="category-tabs" role="tablist" onKeyDown={tabNavigation} aria-label="Muffin Features">{tabs.map(name=><button key={name} role="tab" id={'muffin-features-tab-'+name} aria-controls="muffin-features-panel" tabIndex={tab===name?0:-1} aria-selected={tab===name} disabled={!unlocked(name)} onClick={()=>setTab(name)}>{unlocked(name)?name:'???'}</button>)}</div></div>
 <div className="muffin-panel" role="tabpanel" id="muffin-features-panel" aria-labelledby={'muffin-features-tab-'+tab} aria-label={tab}>
 {tab==='Feed'&&<div className="monster-feed-layout"><article className="item-detail monster-speech"><h2>I AM THE MUFFIN MONSTER</h2><p>I have been watching you, curious creator of pies. Your spinners intrigue me, so... let me eat them. Okay, okay, fine. In exchange, I'll give you some muffins, how's that? The tastier your goods, the more muffins you shall receive. I expect a scrumptious meal out of this! Yum yum!</p><div className="feed-warning"><strong>Feeding is irreversible!</strong><p>You will lose all current currencies, slots, and wheels earnt in this feed.</p></div><p className="feed-gain">You will earn {formatNumber(gain)} muffins on feed</p><button className="feed-button" disabled={disabled||!!problem} onClick={()=>setConfirm(true)}>Feed</button>{problem&&<p className="feed-problem" role="status">{problem}</p>}{state.prestige.feeds>=1&&<div className="feed-multipliers"><strong>Muffin Monster Multipliers</strong><div>×{formatNumber(multipliers.pies,{display:'exact'})} pies</div><div>×{formatNumber(multipliers.rotations,{display:'exact'})} rotations</div><div>×{formatNumber(multipliers.muffins,{display:'exact'})} Muffin gain</div></div>}</article><div className="monster-portrait"><img src={showCat?cat:monster} alt={showCat?'Cat':'Muffin Monster'} /></div></div>}
 {tab==='Milestones'&&<div className="feed-milestones">{FEED_MILESTONES.map(([count,description,implemented])=><article key={count} className={'feed-milestone'+(state.prestige.feeds>=count?' reached':'')}><h2>{count} {count===1?'Feed':'Feeds'}</h2><p>{description}</p>{!implemented&&<small>Not yet implemented</small>}</article>)}</div>}
 {tab==='Flavors'&&unlocked(tab)&&<div className="muffin-flavors">{MUFFIN_FLAVORS.map((flavor,i)=>{const level=state.upgrades[flavor.id],maxed=level>=flavor.maxLevel,quote=quotes[i],effect=upgradeCurrentEffect(state,flavor.id,options);return <article key={flavor.id} className="muffin-flavor"><div className="flavor-copy"><h2>{flavor.name}: {level}</h2><p title={flavor.description}>{flavor.description}</p></div><span className="flavor-effect" title={effect}>{effect}</span><button disabled={disabled||maxed||!quote.count||!!quote.unavailable} onClick={()=>action({type:'buy-global',upgradeId:flavor.id,mode})}>{maxed?'Maxed':formatCurrency(quote.costs.muffins??'0','muffins',{nameCase:'title'})}</button></article>})}</div>}
 {tab==='Factory'&&unlocked(tab)&&<article className="item-detail"><h2>Factory</h2><p>Not yet implemented</p></article>}
 </div>{confirm&&<FeedConfirm disabled={disabled} no={()=>setConfirm(false)} yes={()=>{setConfirm(false);feed()}} />}</section>
}

export const MuffinMonster=memo(MuffinMonsterScreen)
