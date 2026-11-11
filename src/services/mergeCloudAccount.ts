import {inheritAccountClock} from './accountClock'
import type { CloudInfo } from './cloudTypes'
// Independent profile and cloud-save responses may arrive out of order.
export function mergeCloudAccount(current: CloudInfo, incoming: CloudInfo): CloudInfo {
  if (current.accountId !== incoming.accountId || current.playerId !== incoming.playerId) return current
  const merged = { ...incoming }
  if (current.nextNameChangeAt > incoming.nextNameChangeAt) Object.assign(merged, { displayName: current.displayName, nextNameChangeAt: current.nextNameChangeAt, avatarUrl: current.avatarUrl })
  if (current.revision > incoming.revision || current.revision === incoming.revision && current.nextAllowedAt > incoming.nextAllowedAt) Object.assign(merged, { hasSave: current.hasSave, revision: current.revision, savedAt: current.savedAt, nextAllowedAt: current.nextAllowedAt })
  if (current.progressEpoch !== undefined || incoming.progressEpoch !== undefined) merged.progressEpoch = Math.max(current.progressEpoch ?? 0, incoming.progressEpoch ?? 0)
  inheritAccountClock(merged,incoming,current)
  return merged
}
