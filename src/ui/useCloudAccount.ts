import { useContext } from 'react'
import { CloudAccountContext } from './cloudAccountContext'
export function useCloudAccount() {
  const value = useContext(CloudAccountContext)
  if (!value) throw new Error('Cloud account provider is missing.')
  return value
}
