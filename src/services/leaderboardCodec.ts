import { decodeAmount, encodeAmount } from '../persistence/amountCodec'
import type { StoredAmount } from '../persistence/amountCodec'
import { decimal } from '../game/numbers'
import { validDiscordAvatarUrl, validPlayerName } from './playerProfile'
import { LEADERBOARD_STATS, LEADERBOARD_LIMIT } from './leaderboardTypes'
import type { LeaderboardEntry, LeaderboardSnapshot, LeaderboardTotals } from './leaderboardTypes'
export interface StoredLeaderboardSnapshot {
  version:2
  generatedAt:number
  boards:Record<keyof LeaderboardTotals, {playerId:number;name:string;avatarUrl:string;total:StoredAmount}[]>
}
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)
function check(v:unknown):asserts v {if(!v)throw new Error('Invalid leaderboard data.')}
export function encodeLeaderboardTotals(t:LeaderboardTotals) {return Object.fromEntries(LEADERBOARD_STATS.map(c=>[c,encodeAmount(t[c])]))}
export function decodeLeaderboardTotals(raw:unknown,version:1|2=2):LeaderboardTotals {
  const keys=version===1?LEADERBOARD_STATS.slice(0,3):LEADERBOARD_STATS
  check(record(raw)&&Object.keys(raw).length===keys.length&&keys.every(c=>Object.hasOwn(raw,c)))
  const totals=Object.fromEntries(LEADERBOARD_STATS.map(c=>[c,keys.includes(c)?decodeAmount(raw[c]):'0'])) as unknown as LeaderboardTotals
  check(decimal(totals.feeds).isInteger()&&decimal(totals.feeds).lte(Number.MAX_SAFE_INTEGER))
  return totals
}
export function encodeLeaderboard(s:LeaderboardSnapshot):StoredLeaderboardSnapshot {
  return {version:2,generatedAt:s.generatedAt,boards:Object.fromEntries(LEADERBOARD_STATS.map(c=>[c,s.boards[c].map(e=>({...e,total:encodeAmount(e.total)}))])) as StoredLeaderboardSnapshot['boards']}
}
export function decodeLeaderboard(raw:unknown):LeaderboardSnapshot {
  check(record(raw)&&(raw.version===1||raw.version===2)&&Number.isSafeInteger(raw.generatedAt)&&Number(raw.generatedAt)>=0&&record(raw.boards))
  const boards=raw.boards
  check(Object.keys(boards).length===(raw.version===1?3:LEADERBOARD_STATS.length))
  return {generatedAt:Number(raw.generatedAt),boards:Object.fromEntries(LEADERBOARD_STATS.map(c=>{
    const rows=raw.version===1&&(c==='feeds'||c==='muffins')?[]:boards[c];check(Array.isArray(rows)&&rows.length<=LEADERBOARD_LIMIT)
    const entries:LeaderboardEntry[]=rows.map(row=>{
      check(record(row)&&Number.isSafeInteger(row.playerId)&&Number(row.playerId)>0&&typeof row.name==='string'&&validPlayerName(row.name)&&validDiscordAvatarUrl(row.avatarUrl))
      return {playerId:Number(row.playerId),name:row.name,avatarUrl:row.avatarUrl,total:decodeAmount(row.total)}
    })
    if(c==='feeds')check(entries.every(entry=>decimal(entry.total).isInteger()&&decimal(entry.total).lte(Number.MAX_SAFE_INTEGER)))
    check(new Set(entries.map(e=>e.playerId)).size===entries.length)
    check(entries.every((e,i)=>!i||decimal(entries[i-1].total).gt(e.total)||entries[i-1].total===e.total&&entries[i-1].playerId<e.playerId))
    return [c,entries]
  })) as unknown as LeaderboardSnapshot['boards']}
}

// A server-created wire snapshot can retain its canonical stored amount tuples
// after the same complete validation used by the public decoder.
export function validateStoredLeaderboard(raw:unknown):asserts raw is StoredLeaderboardSnapshot{
 check(record(raw)&&raw.version===2);decodeLeaderboard(raw)
}
