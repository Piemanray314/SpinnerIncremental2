import {coalescedRequest} from '../services/coalescedRequest'
import { useCallback, useEffect, useRef, useState, useMemo } from 'react'
import type { ReactNode } from 'react'
import { CloudAccountContext } from './cloudAccountContext'
import { cloudLogout, cloudSession } from '../services/cloudApi'
import { mergeCloudAccount } from '../services/mergeCloudAccount'
import type { CloudInfo, CloudSession } from '../services/cloudTypes'
export function CloudAccountProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<CloudSession | null>(null)
  const [sessions]=useState(()=>coalescedRequest(cloudSession))
  const request = useRef(0), alive = useRef(true)
  const refresh = useCallback(async (signal: AbortSignal) => {
    signal.throwIfAborted()
    const id=request.current
    try{
      const value=await sessions.read(signal)
      if(!signal.aborted&&alive.current&&id===request.current)setSession(current=>value.available&&value.account&&current?.available&&current.account?.accountId===value.account.accountId?{available:true,account:mergeCloudAccount(current.account,value.account)}:value)
    }catch(error){
      if(!signal.aborted&&alive.current&&id===request.current)setSession(current=>current?.available?current:{available:false,error:'Account status could not load. Local play remains available.'})
      throw error
    }
  }, [sessions])
  const updateAccount = useCallback((account: CloudInfo) => {
    if (alive.current) setSession(current => current?.available && current.account?.accountId === account.accountId ? { available: true, account: mergeCloudAccount(current.account, account) } : current)
  }, [])
  const clearAccount = useCallback(() => { ++request.current;sessions.cancel(); setSession({ available: true, account: null }) }, [sessions])
  const signOut = useCallback(async (signal: AbortSignal) => { ++request.current;sessions.cancel(); await cloudLogout(signal); if (!signal.aborted) await refresh(signal) }, [refresh,sessions])
  useEffect(() => {
    const life = new AbortController(); alive.current = true
    const cancel = () => life.abort()
    window.addEventListener('pagehide', cancel)
    void refresh(life.signal).catch(() => { /* refresh owns stale-request and error handling. */ })
    return () => { alive.current = false;sessions.cancel(); cancel(); window.removeEventListener('pagehide', cancel) }
  }, [refresh,sessions])
  const value=useMemo(()=>({session,refresh,updateAccount,clearAccount,signOut}),[session,refresh,updateAccount,clearAccount,signOut])
  return <CloudAccountContext.Provider value={value}>{children}</CloudAccountContext.Provider>
}
