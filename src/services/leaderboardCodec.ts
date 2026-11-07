import { decodeAmount, encodeAmount } from '../persistence/amountCodec'
import type { StoredAmount } from '../persistence/amountCodec'
import { decimal } from '../game/numbers'
import { validDiscordAvatarUrl, validPlayerName } from './playerProfile'
import { LEADERBOARD_CURRENCIES, LEADERBOARD_LIMIT } from './leaderboardTypes'
import type { LeaderboardEntry, LeaderboardSnapshot, LeaderboardTotals } from './leaderboardTypes'
export interface StoredLeaderboardSnapshot {
  version:1
  generatedAt:number
  boards:Record<keyof LeaderboardTotals, {playerId:number;name:string;avatarUrl:string;total:StoredAmount}[]>
}
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)
function check(v:unknown):asserts v {if(!v)throw new Error('Invalid leaderboard data.')}
export function encodeLeaderboardTotals(t:LeaderboardTotals) {return Object.fromEntries(LEADERBOARD_CURRENCIES.map(c=>[c,encodeAmount(t[c])]))}
export function decodeLeaderboardTotals(raw:unknown):LeaderboardTotals {
  check(record(raw)&&Object.keys(raw).length===3&&LEADERBOARD_CURRENCIES.every(c=>Object.hasOwn(raw,c)))
  return Object.fromEntries(LEADERBOARD_CURRENCIES.map(c=>[c,decodeAmount(raw[c])])) as unknown as LeaderboardTotals
}
export function encodeLeaderboard(s:LeaderboardSnapshot):StoredLeaderboardSnapshot {
  return {version:1,generatedAt:s.generatedAt,boards:Object.fromEntries(LEADERBOARD_CURRENCIES.map(c=>[c,s.boards[c].map(e=>({...e,total:encodeAmount(e.total)}))])) as StoredLeaderboardSnapshot['boards']}
}
export function decodeLeaderboard(raw:unknown):LeaderboardSnapshot {
  check(record(raw)&&raw.version===1&&Number.isSafeInteger(raw.generatedAt)&&Number(raw.generatedAt)>=0&&record(raw.boards))
  const boards=raw.boards
  check(Object.keys(boards).length===3)
  return {generatedAt:Number(raw.generatedAt),boards:Object.fromEntries(LEADERBOARD_CURRENCIES.map(c=>{
    const rows=boards[c];check(Array.isArray(rows)&&rows.length<=LEADERBOARD_LIMIT)
    const entries:LeaderboardEntry[]=rows.map(row=>{
      check(record(row)&&Number.isSafeInteger(row.playerId)&&Number(row.playerId)>0&&typeof row.name==='string'&&validPlayerName(row.name)&&validDiscordAvatarUrl(row.avatarUrl))
      return {playerId:Number(row.playerId),name:row.name,avatarUrl:row.avatarUrl,total:decodeAmount(row.total)}
    })
    check(new Set(entries.map(e=>e.playerId)).size===entries.length)
    check(entries.every((e,i)=>!i||decimal(entries[i-1].total).gt(e.total)||entries[i-1].total===e.total&&entries[i-1].playerId<e.playerId))
    return [c,entries]
  })) as unknown as LeaderboardSnapshot['boards']}
}
