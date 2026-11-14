import {leaderboardMetric} from './metrics'
import { LEADERBOARD_STATS, LEADERBOARD_LIMIT, LEADERBOARD_REFRESH_MS } from '../../src/services/leaderboardTypes'
import type { LeaderboardCurrency, LeaderboardSnapshot, LeaderboardTotals } from '../../src/services/leaderboardTypes'
import { validateStoredLeaderboard, decodeLeaderboardTotals } from '../../src/services/leaderboardCodec'
import type { StoredLeaderboardSnapshot } from '../../src/services/leaderboardCodec'
import { encodeAmount } from '../../src/persistence/amountCodec'
import { profile } from './auth'
import { checkReportedAt } from './timestamps'
import { CloudError, json, readJson } from './http'
import type { CloudDatabase, CloudEnv } from './types'
interface Row {playerId:number;name:string;avatarUrl:string;mantissa:string;exponent:number}
// Per-binding/isolate cache: other isolates may retain their preceding snapshot
// for at most one minute. A successful local submission invalidates this cache.
const cache=new WeakMap<CloudDatabase,{until:number;generation:number;snapshot:StoredLeaderboardSnapshot}>()
const refreshes=new WeakMap<CloudDatabase,{generation:number;epoch:number;promise:Promise<StoredLeaderboardSnapshot>}>()
const epochs=new WeakMap<CloudDatabase,number>()
export const invalidateLeaderboards=(db:CloudDatabase)=>{cache.delete(db);epochs.set(db,(epochs.get(db)??0)+1);refreshes.delete(db)}
const BOARD_SQL=new Map(LEADERBOARD_STATS.map(currency=>{const m=currency+'_m',e=currency+'_e';return [currency,'SELECT p.player_id AS playerId,p.name AS name,p.avatar_url AS avatarUrl,s.'+m+' AS mantissa,s.'+e+' AS exponent FROM leaderboard_stats s JOIN player_profiles p ON p.player_id=s.player_id WHERE p.discord_id IS NOT NULL AND p.name IS NOT NULL AND p.avatar_url IS NOT NULL ORDER BY (s.'+m+" <> '0') DESC,s."+e+' DESC,s.'+m+' COLLATE BINARY DESC,s.player_id ASC LIMIT ?1']}))
const STAT_COLUMNS=LEADERBOARD_STATS.flatMap(stat=>[stat+'_m',stat+'_e'])
const STAT_UPDATES=STAT_COLUMNS.map(column=>column+'='+(column.startsWith('feeds_')||column.startsWith('muffins_')?'CASE WHEN ?16=1 THEN leaderboard_stats.'+column+' ELSE excluded.'+column+' END':'excluded.'+column))
const UPSERT_STATS='INSERT INTO leaderboard_stats(player_id,'+STAT_COLUMNS.join(',')+',updated_at) SELECT '+Array.from({length:STAT_COLUMNS.length+2},(_,i)=>'?'+(i+1)).join(',')+' WHERE EXISTS(SELECT 1 FROM cloud_profiles WHERE discord_id=?14 AND progress_epoch=?15) ON CONFLICT(player_id) DO UPDATE SET '+STAT_UPDATES.join(',')+',updated_at=excluded.updated_at WHERE leaderboard_stats.updated_at<=?13 RETURNING updated_at'
export async function leaderboardSnapshot(env:CloudEnv,now:number):Promise<StoredLeaderboardSnapshot> {
  const db=env.SPINNER_DB!,hit=cache.get(db)
  const generation=(await db.prepare('SELECT generation FROM leaderboard_cache_epoch WHERE id=1').first<{generation:number}>())!.generation
  if(hit&&hit.generation===generation&&now>=hit.snapshot.generatedAt&&now<hit.until){leaderboardMetric(env,true,0);return hit.snapshot}
  const epoch=epochs.get(db)??0,existing=refreshes.get(db)
  if(existing&&existing.generation===generation&&existing.epoch===epoch)return existing.promise
  const build=async()=>{
  const boards=Object.fromEntries(await Promise.all(LEADERBOARD_STATS.map(async currency=>{
    // Currency is from the closed registry, never interpolated request input.
    const rows=await db.prepare(BOARD_SQL.get(currency)!).bind(LEADERBOARD_LIMIT).all<Row>()
    return [currency,rows.results.map(row=>({playerId:row.playerId,name:row.name,avatarUrl:row.avatarUrl,total:[row.mantissa,row.exponent]}))]
  })))
  const snapshot={version:2,generatedAt:now,boards}
  validateStoredLeaderboard(snapshot)
  leaderboardMetric(env,false,Object.values(snapshot.boards).reduce((count,rows)=>count+rows.length,0))
  if((epochs.get(db)??0)===epoch&&(cache.get(db)?.generation??-1)<=generation)cache.set(db,{generation,until:now+LEADERBOARD_REFRESH_MS,snapshot})
  return snapshot
  }
  const promise=build(),entry={generation,epoch,promise}
  refreshes.set(db,entry)
  try{return await promise}finally{if(refreshes.get(db)===entry)refreshes.delete(db)}
}
export async function submitLeaderboard(request:Request,env:CloudEnv,account:string,now:number):Promise<Response> {
  const raw=await readJson(request,2048)
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new CloudError('input',400,'Invalid leaderboard report.')
  const input=raw as Record<string,unknown>
  if(input.accountId!==account)throw new CloudError('account_changed',409,'The signed-in account changed. Refresh account status.')
  if((input.version!==1&&input.version!==2)||Object.keys(input).some(k=>!['version','accountId','totals','progressEpoch','reportedAt'].includes(k)))throw new CloudError('input',422,'This leaderboard report is not supported.')
  checkReportedAt(input.reportedAt,now)
  const epoch=input.progressEpoch??0
  if(!Number.isSafeInteger(epoch)||Number(epoch)<0)throw new CloudError('input',422,'Invalid progress generation.')
  let totals:LeaderboardTotals
  try {totals=decodeLeaderboardTotals(input.totals,input.version as 1|2)}catch{throw new CloudError('invalid_stats',422,'Leaderboard totals could not be validated. Your previous report is unchanged.')}
  const player=await profile(env,account),values=LEADERBOARD_STATS.flatMap(c=>encodeAmount(totals[c]))
  if(player.progress_epoch!==epoch)throw new CloudError('progress_reset',409,'This progress predates a reset. Reload before reporting stats.')
  const updated=await env.SPINNER_DB!.prepare(UPSERT_STATS).bind(player.player_id,...values,now,now-LEADERBOARD_REFRESH_MS,account,Number(epoch),input.version===1?1:0).first<{updated_at:number}>()
  if(!updated){if((await profile(env,account)).progress_epoch!==epoch)throw new CloudError('progress_reset',409,'This progress predates a reset. Reload before reporting stats.');const existing=await env.SPINNER_DB!.prepare('SELECT updated_at FROM leaderboard_stats WHERE player_id=?1').bind(player.player_id).first<{updated_at:number}>();throw new CloudError('leaderboard_cooldown',429,'Wait a minute before refreshing your leaderboard stats.',(existing?.updated_at??now)+LEADERBOARD_REFRESH_MS)}
  invalidateLeaderboards(env.SPINNER_DB!)
  return json({snapshot:await leaderboardSnapshot(env,now),nextAllowedAt:now+LEADERBOARD_REFRESH_MS})
}
// Kept as named exports for a small, explicit API contract.
export type { LeaderboardCurrency, LeaderboardSnapshot }
