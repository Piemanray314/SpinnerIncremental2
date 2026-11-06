import { createContext } from 'react'
import type { CloudInfo, CloudSession } from '../services/cloudTypes'
export interface CloudAccountValue {
  session: CloudSession | null
  refresh(signal: AbortSignal): Promise<void>
  signOut(signal: AbortSignal): Promise<void>
  updateAccount(account: CloudInfo): void
  clearAccount(): void
}
export const CloudAccountContext = createContext<CloudAccountValue | null>(null)
