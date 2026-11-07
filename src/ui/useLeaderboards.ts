import { useContext, useEffect, useState, useSyncExternalStore } from 'react'
import { CloudAccountContext } from './cloudAccountContext'
import { LeaderboardClient } from '../services/leaderboardClient'
import { leaderboardApi } from '../services/leaderboardApi'
import { game } from '../runtime/browser'
export function useLeaderboards(active:boolean,unlocked:boolean,open:boolean){
  const account=useContext(CloudAccountContext)?.session
  const accountId=account?.available?account.account?.accountId??null:null
  const [client]=useState(()=>{
    let storage:Storage|undefined
    try{storage=window.localStorage}catch{/* Optional public cache. */}
    return new LeaderboardClient({api:leaderboardApi,now:()=>Date.now(),storage,totals:()=>{const view=game.getSnapshot();const s=view.state;return view.mode==='active'&&s?{pies:s.lifetimePies,rotations:s.lifetimeRotations,scraps:s.lifetimeScraps}:null},repeat:(callback,ms)=>{const timer=window.setInterval(callback,ms);return()=>window.clearInterval(timer)}})
  })
  useEffect(()=>{client.start(accountId,active);const stop=()=>client.stop();window.addEventListener('pagehide',stop);return()=>{window.removeEventListener('pagehide',stop);client.stop()}},[client,accountId,active])
  useEffect(()=>{client.setUnlocked(unlocked)},[client,unlocked])
  useEffect(()=>{if(open)client.open()},[client,open,accountId,active])
  const view=useSyncExternalStore(client.subscribe,client.getSnapshot)
  const [now,setNow]=useState(Date.now)
  useEffect(()=>{if(!open)return;const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(timer)},[open])
  return {...view,refresh:()=>void client.refresh(),refreshInSeconds:Math.min(60,Math.max(0,Math.ceil((view.nextAllowedAt-now)/1000))),signedIn:!!accountId}
}
