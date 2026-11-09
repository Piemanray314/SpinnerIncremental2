import { CloudRequestError } from './cloudApi'
import { decodeLeaderboard, encodeLeaderboardTotals } from './leaderboardCodec'
import type { LeaderboardSnapshot, LeaderboardTotals } from './leaderboardTypes'
export interface LeaderboardReply {snapshot:LeaderboardSnapshot;nextAllowedAt?:number}
export interface LeaderboardApi {read(signal:AbortSignal):Promise<LeaderboardReply>;submit(accountId:string,totals:LeaderboardTotals,signal:AbortSignal,progressEpoch?:number):Promise<LeaderboardReply>}
async function request(signal:AbortSignal,body?:unknown):Promise<LeaderboardReply> {
  const response=await fetch('/api/cloud/leaderboards',{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),...(body?{headers:{'Content-Type':'application/json','X-Spinner-Request':'1'},body:JSON.stringify(body)}:{})})
  if(!response.headers.get('Content-Type')?.includes('application/json'))throw new CloudRequestError('unavailable','Leaderboards are available on the configured hosted game.')
  const text=await response.text()
  if(text.length>256*1024)throw new CloudRequestError('protocol','The leaderboard response is too large.')
  let value:unknown
  try {value=JSON.parse(text)}catch{throw new CloudRequestError('protocol','Leaderboards returned an invalid response.')}
  const raw=value as {error?:{code?:string;message?:string;retryAt?:number};snapshot?:unknown;nextAllowedAt?:number}|null
  if(!response.ok)throw new CloudRequestError(typeof raw?.error?.code==='string'?raw.error.code:'unavailable',typeof raw?.error?.message==='string'?raw.error.message:'Leaderboards are unavailable.',raw?.error?.retryAt)
  try {
    if(raw?.nextAllowedAt!==undefined&&(!Number.isSafeInteger(raw.nextAllowedAt)||raw.nextAllowedAt<0))throw Error('Invalid deadline')
    return {snapshot:decodeLeaderboard(raw?.snapshot),...(raw?.nextAllowedAt===undefined?{}:{nextAllowedAt:raw.nextAllowedAt})}
  }catch{throw new CloudRequestError('protocol','Leaderboards returned invalid data. Your local progress is unchanged.')}
}
export const leaderboardApi:LeaderboardApi={read:signal=>request(signal),submit:(accountId,totals,signal,progressEpoch=0)=>request(signal,{version:2,accountId,progressEpoch,reportedAt:Date.now(),totals:encodeLeaderboardTotals(totals)})}
