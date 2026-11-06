import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { CloudAccountContext } from './cloudAccountContext'
import { cloudLogout, cloudSession } from '../services/cloudApi'
import { mergeCloudAccount } from '../services/mergeCloudAccount'
import type { CloudInfo, CloudSession } from '../services/cloudTypes'
export function CloudAccountProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<CloudSession | null>(null)
  const request = useRef(0), alive = useRef(true)
  const refresh = useCallback(async (signal: AbortSignal) => {
    signal.throwIfAborted()
    const id = ++request.current, value = await cloudSession(signal)
    if (!signal.aborted && alive.current && id === request.current) setSession(current => value.available && value.account && current?.available && current.account?.accountId === value.account.accountId ? { available: true, account: mergeCloudAccount(current.account, value.account) } : value)
  }, [])
  const updateAccount = useCallback((account: CloudInfo) => {
    if (alive.current) setSession(current => current?.available && current.account?.accountId === account.accountId ? { available: true, account: mergeCloudAccount(current.account, account) } : current)
  }, [])
  const clearAccount = useCallback(() => { ++request.current; setSession({ available: true, account: null }) }, [])
  const signOut = useCallback(async (signal: AbortSignal) => { ++request.current; await cloudLogout(signal); if (!signal.aborted) await refresh(signal) }, [refresh])
  useEffect(() => {
    const life = new AbortController(); alive.current = true
    const cancel = () => life.abort()
    window.addEventListener('pagehide', cancel)
    void refresh(life.signal).catch(() => { if (!life.signal.aborted && alive.current) setSession({ available: false }) })
    return () => { alive.current = false; cancel(); window.removeEventListener('pagehide', cancel) }
  }, [refresh])
  return <CloudAccountContext.Provider value={{ session, refresh, updateAccount, clearAccount, signOut }}>{children}</CloudAccountContext.Provider>
}
