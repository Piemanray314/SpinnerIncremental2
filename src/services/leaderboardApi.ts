import {requestCloudJson} from './jsonRequest'
import { CloudRequestError } from './cloudApi'
import { decodeLeaderboard, encodeLeaderboardTotals } from './leaderboardCodec'
import type { LeaderboardSnapshot, LeaderboardTotals } from './leaderboardTypes'
export interface LeaderboardReply {snapshot:LeaderboardSnapshot;nextAllowedAt?:number}
export interface LeaderboardApi {read(signal:AbortSignal):Promise<LeaderboardReply>;submit(accountId:string,totals:LeaderboardTotals,signal:AbortSignal,progressEpoch?:number):Promise<LeaderboardReply>}
async function request(signal:AbortSignal,body?:unknown):Promise<LeaderboardReply> {
  const value=await requestCloudJson('leaderboards',signal,body,{maximum:256*1024,unavailable:'Leaderboards are available on the configured hosted game.',invalid:'Leaderboards returned an invalid response.',tooLarge:'The leaderboard response is too large.',failure:'Leaderboards are unavailable.'})
  const raw=value as {snapshot?:unknown;nextAllowedAt?:number}|null
  try {
    if(raw?.nextAllowedAt!==undefined&&(!Number.isSafeInteger(raw.nextAllowedAt)||raw.nextAllowedAt<0))throw Error('Invalid deadline')
    return {snapshot:decodeLeaderboard(raw?.snapshot),...(raw?.nextAllowedAt===undefined?{}:{nextAllowedAt:raw.nextAllowedAt})}
  }catch{throw new CloudRequestError('protocol','Leaderboards returned invalid data. Your local progress is unchanged.')}
}
export const leaderboardApi:LeaderboardApi={read:signal=>request(signal),submit:(accountId,totals,signal,progressEpoch=0)=>request(signal,{version:2,accountId,progressEpoch,reportedAt:Date.now(),totals:encodeLeaderboardTotals(totals)})}
