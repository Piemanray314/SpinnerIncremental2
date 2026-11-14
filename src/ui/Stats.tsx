import {earnedThisFeed} from '../game/feedEarnings'
import {monsterUnlocked} from '../game/muffins'
import {useEffect,useState} from 'react'
import type {GameState} from '../game/types'
import type {Playtime} from '../game/playtime'
import {orderedCurrencies,currencyName} from '../presentation/currencies'
import {LIFETIME_KEYS} from '../game/currencies'
import {formatPlaytime} from '../presentation/playtime'
import {supportCapacity} from '../game/progression'
import {useFormatting} from './useFormatting'
function PlaytimeRows({getPlaytime,fallback}:{getPlaytime:()=>Playtime|null;fallback:Playtime}){
 const [,refresh]=useState(0)
 useEffect(()=>{const timer=window.setInterval(()=>refresh(n=>n+1),1000);return()=>window.clearInterval(timer)},[])
 const time=getPlaytime()??fallback
 return <>{[['Active Playtime',formatPlaytime(time.activeMs)],['Total Time',formatPlaytime(time.totalMs)]].map(([name,value])=><div key={name}><dt>{name}:</dt><dd>{value}</dd></div>)}</>
}
export function Stats({state,getPlaytime}:{state:GameState;getPlaytime:()=>Playtime|null}){
 const {formatCurrency,formatNumber}=useFormatting()
 const earned=earnedThisFeed(state)
 const rows=[...(monsterUnlocked(state)?orderedCurrencies().map(c=>[currencyName(c,undefined,'title')+' Earned This Feed',formatCurrency(earned[c],c)]):[]),...orderedCurrencies().map(c=>['Lifetime '+currencyName(c,undefined,'title'),formatCurrency(state[LIFETIME_KEYS[c]],c)]),['Completed Spins',formatNumber(state.settled)],['Slots Rolled',formatNumber(state.slotcha.settled)],['Owned Slots',formatNumber(state.slots.length)],['Owned Wheels',formatNumber(state.wheels.length)],['Active Supports',formatNumber(state.loadout.supportWheelIds.filter(Boolean).length)+' / '+formatNumber(supportCapacity(state.upgrades))]]
 return <section className="screen stats-screen"><div className="screen-heading"><h1>Stats</h1></div><dl className="stats-list"><PlaytimeRows getPlaytime={getPlaytime} fallback={state.playtime}/>{rows.map(([name,value])=><div key={name}><dt>{name}:</dt><dd>{value}</dd></div>)}</dl></section>
}
