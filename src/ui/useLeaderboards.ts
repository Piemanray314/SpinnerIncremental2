import { leaderboardTotals } from '../services/leaderboardTotals'
import { localProgressEpoch } from '../services/progressEpoch'
import { useContext, useEffect, useState, useSyncExternalStore } from 'react'
import { CloudAccountContext } from './cloudAccountContext'
import { LeaderboardClient } from '../services/leaderboardClient'
import { leaderboardApi } from '../services/leaderboardApi'
import { game } from '../runtime/browser'
export function useLeaderboards(active:boolean,unlocked:boolean,open:boolean){
  const account=useContext(CloudAccountContext)?.session
  const accountId=account?.available?account.account?.accountId??null:null
  const progressEpoch=account?.available?account.account?.progressEpoch??0:0
  const [client]=useState(()=>{
    let storage:Storage|undefined
    try{storage=window.localStorage}catch{/* Optional public cache. */}
    return new LeaderboardClient({api:leaderboardApi,now:()=>Date.now(),mono:()=>performance.now(),storage,totals:()=>{const view=game.getSnapshot();const s=view.state;const totals=view.mode==='active'&&s?leaderboardTotals(s):null;return totals&&Object.values(totals).some(value=>value!=='0')?totals:null},repeat:(callback,ms)=>{const timer=window.setInterval(callback,ms);return()=>window.clearInterval(timer)}})
  })
  useEffect(()=>{let localEpoch=0;if(accountId){const s=game.getSnapshot().state,clean=!!s&&s.lifetimePies==='0'&&s.lifetimeRotations==='0'&&s.lifetimeScraps==='0'&&s.lifetimeMuffins==='0'&&s.prestige.feeds===0&&s.accepted===0&&s.slotcha.accepted===0;try{localEpoch=localProgressEpoch(localStorage,accountId,progressEpoch,clean)}catch{localEpoch=clean?progressEpoch:0}}client.start(accountId,active,localEpoch);const stop=()=>client.stop();window.addEventListener('pagehide',stop);return()=>{window.removeEventListener('pagehide',stop);client.stop()}},[client,accountId,active,progressEpoch])
  useEffect(()=>{client.setUnlocked(unlocked)},[client,unlocked])
  useEffect(()=>{if(open)client.open()},[client,open,accountId,active])
  const view=useSyncExternalStore(client.subscribe,client.getSnapshot)
  const [,setTick]=useState(0)
  useEffect(()=>{if(!open)return;const timer=window.setInterval(()=>setTick(value=>value+1),1000);return()=>window.clearInterval(timer)},[open])
  return {...view,refresh:()=>void client.refresh(),refreshInSeconds:Math.min(60,Math.max(0,Math.ceil(client.remainingMs()/1000))),signedIn:!!accountId}
}
