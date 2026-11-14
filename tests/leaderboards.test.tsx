import {leaderboardSnapshot} from '../server/cloud/leaderboards'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {leaderboardTotals} from '../src/services/leaderboardTotals'
import {decodeLeaderboardTotals} from '../src/services/leaderboardCodec'
import {afterEach,describe,it,expect,vi} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {cloudDatabase} from './fixtures/cloudDatabase'
import {handleCloud} from '../server/cloud/handler'
import {hash} from '../server/cloud/http'
import {readProfile} from '../server/cloud/players'
import {encodeAmount} from '../src/persistence/amountCodec'
import {encodeLeaderboard,decodeLeaderboard,encodeLeaderboardTotals} from '../src/services/leaderboardCodec'
import {LeaderboardClient,LEADERBOARD_CACHE_KEY} from '../src/services/leaderboardClient'
import {CloudRequestError} from '../src/services/cloudApi'
import {LEADERBOARD_AUTOMATIC_MS} from '../src/services/leaderboardTypes'
import type {LeaderboardSnapshot,LeaderboardTotals} from '../src/services/leaderboardTypes'
import type {CloudEnv} from '../server/cloud/types'
import {Leaderboards} from '../src/ui/Leaderboards'
import {freshState} from '../src/game/engine'
import {screenUnlocked} from '../src/game/guide'
import {UPGRADE} from '../src/content/upgradeIds'
import {encodeSave} from '../src/persistence/codec'
const origin='https://leaderboards.example.test',user='123456789012345678',other='223456789012345678',owner='323456789012345678',avatar='https://cdn.discordapp.com/embed/avatars/0.png'
const totals=(pies='0',rotations='0',scraps='0',feeds='0',muffins='0'):LeaderboardTotals=>({pies,rotations,scraps,feeds,muffins})
const snapshot=(now=1000):LeaderboardSnapshot=>({generatedAt:now,boards:{pies:[],rotations:[],scraps:[],feeds:[],muffins:[]}})
async function fixture(){
 const f=cloudDatabase();let now=100000
 const env:CloudEnv={SPINNER_DB:f.db,CLOUD_ORIGIN:origin,DISCORD_CLIENT_ID:'423456789012345678',DISCORD_CLIENT_SECRET:'test-only-not-a-credential',OWNER_DISCORD_ID:owner}
 const tokens=new Map<string,string>();const ids=new Map<string,number>()
 for(const [i,account] of [user,other,owner].entries()){
  f.sqlite.prepare('INSERT INTO cloud_profiles(discord_id,display_name) VALUES(?,?)').run(account,'Private Provider Label')
  const p=await readProfile(env,account);ids.set(account,p.player_id)
  const token=String(i+1).repeat(64);tokens.set(account,token);await f.db.prepare('INSERT INTO cloud_sessions VALUES(?1,?2,?3)').bind(await hash(token),account,now+86400000).run()
 }
 const call=(method='GET',body?:unknown,account:string|null=user,headers:Record<string,string>={})=>handleCloud(new Request(origin+'/api/cloud/leaderboards',{method,headers:{Origin:origin,'Content-Type':'application/json','X-Spinner-Request':'1',...(account?{Cookie:'__Host-spinner_session='+tokens.get(account)}:{}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})}),env,{fetch:vi.fn(),now:()=>now})
 const report=(t:LeaderboardTotals,account=user)=>call('POST',{version:2,accountId:account,totals:encodeLeaderboardTotals(t)},account)
 const row=(account=user)=>f.sqlite.prepare('SELECT * FROM leaderboard_stats WHERE player_id=?').get(ids.get(account)!)
 return {...f,env,ids,call,report,row,now:()=>now,advance:(ms:number)=>{now+=ms}}
}
afterEach(()=>vi.restoreAllMocks())
describe('D1 lifetime leaderboards',()=>{
 it('allows anonymous reads but only authenticated reports; exposes public game profiles rather than account records',async()=>{
  const f=await fixture();try{
   expect((await f.call('GET',undefined,null)).status).toBe(200)
   expect((await f.call('POST',{version:1,accountId:user,totals:encodeLeaderboardTotals(totals('5'))},null)).status).toBe(401)
   expect((await f.call('POST',{version:1,accountId:user,totals:encodeLeaderboardTotals(totals('5'))},user,{Origin:'https://wrong.test'})).status).toBe(403)
   expect((await f.call('DELETE')).status).toBe(405)
   const response=await f.report(totals('5','3','0.5'));expect(response.status).toBe(200)
   const raw=await response.json() as {snapshot:unknown};const parsed=decodeLeaderboard(raw.snapshot)
   expect(parsed.boards.pies[0]).toMatchObject({playerId:f.ids.get(user),name:'Player '+f.ids.get(user),total:'5'})
   const text=JSON.stringify(raw);expect(text).not.toContain('accountId');expect(text).not.toContain('discord_id');expect(text).not.toContain('Private Provider Label');expect(text).not.toContain('token');expect(text).not.toContain('payload')
  }finally{f.close()}
 })
 it('atomically publishes all totals and enforces 60 seconds even for the owner and concurrent requests',async()=>{
  const f=await fixture();try{
   const before=f.sqlite.prepare('SELECT * FROM cloud_profiles WHERE discord_id=?').get(user)
   const responses=await Promise.all([f.report(totals('100','200','300')),f.report(totals('1','2','3'))]);expect(responses.map(r=>r.status).sort()).toEqual([200,429])
   const row=f.row()!;expect([['1',2,'2',2,'3',2],['1',0,'2',0,'3',0]]).toContainEqual([row.pies_m,row.pies_e,row.rotations_m,row.rotations_e,row.scraps_m,row.scraps_e])
   expect(f.sqlite.prepare('SELECT * FROM cloud_profiles WHERE discord_id=?').get(user)).toEqual(before)
   expect((await f.report(totals('8'),owner)).status).toBe(200);expect((await f.report(totals('9'),owner)).status).toBe(429)
   f.advance(59999);expect((await f.report(totals('2'))).status).toBe(429);f.advance(1);expect((await f.report(totals('2'))).status).toBe(200)
   expect(f.row()?.pies_m).toBe('2')
  }finally{f.close()}
 })
 it('ranks huge values exactly without native-number conversion, including close mantissas and deterministic ties',async()=>{
  const f=await fixture();try{
   const lower='1.000000000000000000000000000000000000001e+150000',higher='1.000000000000000000000000000000000000002e+150000'
   expect((await f.report(totals(lower,'0','1'),user)).status).toBe(200)
   expect((await f.report(totals(higher,'1e-1000','1'),other)).status).toBe(200)
   const response=await f.report(totals(lower,'0.1','2'),owner),body=await response.json() as {snapshot:unknown};const data=decodeLeaderboard(body.snapshot)
   expect(data.boards.pies.map(e=>e.playerId)).toEqual([f.ids.get(other),1,f.ids.get(user)])
   expect(data.boards.rotations.map(e=>e.total)).toEqual(['0.1','1e-1000','0'])
   expect(data.boards.scraps.map(e=>e.playerId)).toEqual([1,f.ids.get(user),f.ids.get(other)])
   expect(data.boards.pies[0].total).toBe(higher)
  }finally{f.close()}
 })
 it('returns the top 100 independently per currency and excludes the reserved unlinked profile',async()=>{
  const f=await fixture();try{
   // A separate unlinked identity with stats is still not eligible for publication.
   f.sqlite.prepare('INSERT INTO player_profiles(player_id,name,name_key,avatar_url) VALUES(500,?,?,?)').run('Reserved','reserved',avatar)
   const insert=f.sqlite.prepare('INSERT INTO leaderboard_stats(player_id,pies_m,pies_e,rotations_m,rotations_e,scraps_m,scraps_e,updated_at) VALUES(?,?,?,?,?,?,?,?)')
   insert.run(500,'9',100000,'9',100000,'9',100000,f.now())
   for(let i=0;i<105;i++){
    const account=String(500000000000000000n+BigInt(i));f.sqlite.prepare('INSERT INTO cloud_profiles(discord_id,display_name) VALUES(?,?)').run(account,'Internal')
    f.sqlite.prepare('INSERT INTO player_profiles(discord_id,name,name_key,avatar_url) VALUES(?,?,?,?)').run(account,'Test '+i,'test '+i,avatar)
    const id=Number(f.sqlite.prepare('SELECT player_id FROM player_profiles WHERE discord_id=?').get(account)!.player_id)
    insert.run(id,...encodeAmount(String(i+1)),...encodeAmount(String(105-i)),...encodeAmount('0'),f.now())
   }
   const body=await (await f.call('GET',undefined,null)).json() as {snapshot:unknown};const data=decodeLeaderboard(body.snapshot)
   expect(data.boards.pies).toHaveLength(100);expect(data.boards.pies[0].total).toBe('105');expect(data.boards.pies.at(-1)?.total).toBe('6')
   expect(data.boards.rotations[0].name).toBe('Test 0');expect(JSON.stringify(body)).not.toContain('Reserved')
  }finally{f.close()}
 })
 it('caches public reads for a minute and refreshes immediately after a successful report; latest totals may decrease',async()=>{
  const f=await fixture();try{
   await f.report(totals('100'));f.sqlite.prepare('UPDATE leaderboard_stats SET pies_m=?,pies_e=?').run('2',2)
   const read=async()=>decodeLeaderboard((await (await f.call('GET')).json() as {snapshot:unknown}).snapshot)
   expect((await read()).boards.pies[0].total).toBe('100');f.advance(60000);expect((await read()).boards.pies[0].total).toBe('200')
   const response=await f.report(totals('1'));expect(decodeLeaderboard((await response.json() as {snapshot:unknown}).snapshot).boards.pies[0].total).toBe('1')
  }finally{f.close()}
 })
 it('refuses malformed/versioned/noncanonical reports without changing the previous row or save metadata',async()=>{
  const f=await fixture();try{
   await f.report(totals('10'));f.advance(60000);const before=f.row()
   for(const body of [{version:3,accountId:user,totals:encodeLeaderboardTotals(totals())},{version:1,accountId:other,totals:encodeLeaderboardTotals(totals())},{version:1,accountId:user,totals:{pies:['0',1],rotations:['0',0],scraps:['0',0]}},{version:1,accountId:user,totals:{pies:['1',0]}},{version:1,accountId:user,totals:encodeLeaderboardTotals(totals()),playerId:1}])expect((await f.call('POST',body)).status).toBeGreaterThanOrEqual(400)
   expect(f.row()).toEqual(before)
   const large=await f.call('POST',{accountId:user,extra:'x'.repeat(3000)});expect(large.status).toBe(413)
  }finally{f.close()}
 })
 it('preserves the prior report on storage failure and exposes only sanitized diagnostics',async()=>{
  const f=await fixture(),log=vi.spyOn(console,'error').mockImplementation(()=>{});try{
   await f.report(totals('10'));f.advance(60000);const before=f.row(),prepare=f.db.prepare
   f.db.prepare=sql=>{if(sql.startsWith('INSERT INTO leaderboard_stats'))throw Error('Secret SQL fixture');return prepare(sql)}
   const response=await f.report(totals('20'));expect(response.status).toBe(503);expect(await response.text()).not.toContain('Secret SQL fixture');expect(f.row()).toEqual(before);expect(JSON.stringify(log.mock.calls)).not.toContain(user)
  }finally{f.close()}
 })
})
function clientFixture(storage=new Map<string,string>()){
 let now=1000,mono=0,t=totals('5'),callback=()=>{},interval=0,cancelled=0
 const api={read:vi.fn(async(_signal:AbortSignal)=>{void _signal;return {snapshot:snapshot(now)}}),submit:vi.fn(async(_account:string,_totals:LeaderboardTotals,_signal:AbortSignal)=>{void _account;void _totals;void _signal;return {snapshot:snapshot(now),nextAllowedAt:now+60000}})}
 const client=new LeaderboardClient({api,now:()=>now,mono:()=>mono,totals:()=>t,repeat:(cb,ms)=>{callback=cb;interval=ms;return()=>{cancelled++}},storage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>{storage.set(k,v)}}})
 const flush=async()=>{for(let i=0;i<5;i++)await Promise.resolve()}
 return {client,api,storage,flush,setTotals:(value:LeaderboardTotals)=>{t=value},advance:(n:number)=>{now+=n;mono+=n},shiftWall:(n:number)=>{now+=n},tick:()=>callback(),interval:()=>interval,cancelled:()=>cancelled}
}
describe('leaderboard browser-client lifecycle',()=>{
 it('submits initially and every 15 minutes with current totals; manual refresh submits too',async()=>{
  const f=clientFixture();f.client.start(user,true);await f.flush();expect(f.api.submit).toHaveBeenCalledTimes(1);expect(f.interval()).toBe(900000)
  f.advance(LEADERBOARD_AUTOMATIC_MS);f.setTotals(totals('9','8','7','123','1.25e+1000'));f.tick();await f.flush();expect(f.api.submit).toHaveBeenLastCalledWith(user,totals('9','8','7','123','1.25e+1000'),expect.any(AbortSignal),0)
  f.advance(60000);await f.client.refresh();expect(f.api.submit).toHaveBeenCalledTimes(3);f.client.stop();expect(f.cancelled()).toBeGreaterThan(0)
 })
 it('lets signed-out viewers read and preserves refresh cooldown and data across reload/navigation',async()=>{
  const f=clientFixture();f.client.setUnlocked(true);f.client.start(null,true);f.client.open();await f.flush();expect(f.api.read).toHaveBeenCalledTimes(1);await f.client.refresh();expect(f.api.read).toHaveBeenCalledTimes(1)
  const reload=clientFixture(f.storage);reload.client.start(null,true);reload.client.open();await reload.flush();expect(reload.client.getSnapshot().data).not.toBeNull();await reload.client.refresh();expect(reload.api.read).not.toHaveBeenCalled();reload.advance(60000);await reload.client.refresh();expect(reload.api.read).toHaveBeenCalledTimes(1);f.client.stop();reload.client.stop()
 })
 it('retains the remaining server cooldown after a signed-in reload instead of starting a fresh minute',async()=>{
  const f=clientFixture();f.client.start(user,true);await f.flush();f.client.stop()
  const reload=clientFixture(f.storage);reload.advance(30000);reload.api.submit.mockRejectedValue(new CloudRequestError('leaderboard_cooldown','Wait',61000));reload.client.start(user,true);await reload.flush();expect(reload.client.getSnapshot().nextAllowedAt).toBe(61000);reload.client.stop()
 })
 it('does not publish from standby, or when a new UI unlock changes; anonymous automatic reads use the 15-minute timer',async()=>{
  const f=clientFixture();f.client.start(user,false);await f.flush();expect(f.api.submit).not.toHaveBeenCalled();f.client.open();await f.flush();expect(f.api.read).toHaveBeenCalledTimes(1)
  f.client.start(null,true);f.client.setUnlocked(true);f.advance(LEADERBOARD_AUTOMATIC_MS);f.tick();await f.flush();expect(f.api.read).toHaveBeenCalledTimes(2);expect(f.api.submit).not.toHaveBeenCalled();f.client.stop()
 })
 it('serializes manual spam and ignores requests completed after stop or account change',async()=>{
  const f=clientFixture();let finish!:(value:{snapshot:LeaderboardSnapshot;nextAllowedAt:number})=>void
  f.api.submit.mockImplementation(()=>new Promise(resolve=>{finish=resolve}));f.client.start(user,true);await Promise.all([f.client.refresh(),f.client.refresh()]);expect(f.api.submit).toHaveBeenCalledTimes(1)
  const signal=f.api.submit.mock.calls[0][2];f.client.stop();expect(signal.aborted).toBe(true);finish({snapshot:snapshot(9999),nextAllowedAt:99999});await f.flush();expect(f.client.getSnapshot()).toMatchObject({busy:false,data:null})
 })
 it('keeps cached data on failure and treats server cooldown as read-only fallback',async()=>{
  const f=clientFixture();f.api.submit.mockRejectedValue(new CloudRequestError('leaderboard_cooldown','Wait',61000));f.client.start(user,true);await f.flush();expect(f.api.read).toHaveBeenCalledTimes(1);expect(f.client.getSnapshot()).toMatchObject({busy:false,nextAllowedAt:61000})
  const before=f.client.getSnapshot().data;f.advance(60000);f.api.submit.mockRejectedValue(new Error('Network fixture'));await f.client.refresh();expect(f.client.getSnapshot().data).toBe(before);expect(f.client.getSnapshot().message).toContain('could not refresh');f.client.stop()
 })
 it.each([-86400000,86400000])('bounds active waits by monotonic time despite wall clock shift %s',async shift=>{
  const f=clientFixture();f.client.start(null,true);f.client.open();await f.flush()
  f.shiftWall(shift);f.advance(59999);await f.client.refresh();expect(f.api.read).toHaveBeenCalledTimes(1)
  f.advance(1);await f.client.refresh();expect(f.api.read).toHaveBeenCalledTimes(2);f.client.stop()
 })
 it('ignores corrupt public caches and keeps economics/saves unchanged',async()=>{
  const cache=new Map([[LEADERBOARD_CACHE_KEY,'{"version":99}']]),f=clientFixture(cache),s=freshState(),before=encodeSave(s)
  expect(f.client.getSnapshot().data).toBeNull();f.client.start(user,true);await f.flush();expect(encodeSave(s)).toEqual(before);f.client.stop()
 })
})
describe('minimal leaderboard presentation and protocol',()=>{
 it('unlocks only with Slotcha and formats three ranked lists safely with exact titles',()=>{
  const s=freshState();expect(screenUnlocked(s,'Leaderboards')).toBe(false);s.upgrades[UPGRADE.spinningForSlots]=1;expect(screenUnlocked(s,'Leaderboards')).toBe(true)
  const data=snapshot();const row={playerId:2,name:'<b>Player</b>',avatarUrl:avatar,total:'1e+150000'};const filled={...data,boards:{pies:[row],rotations:[],scraps:[],feeds:[],muffins:[]}}
  const html=renderToStaticMarkup(<Leaderboards data={filled} loading={false} message="" refreshInSeconds={59} refresh={()=>{}} signedIn />)
  expect(html).toContain('Lifetime Pies');expect(html).toContain('Lifetime Rotations');expect(html).toContain('Lifetime Scraps');expect(html).toContain('&lt;b&gt;Player&lt;/b&gt;');expect(html).toContain('Refresh in 59s');expect(html).not.toContain('<b>Player</b>')
 })
 it('rejects duplicate, unsorted and noncanonical response rows',()=>{
  const row={playerId:2,name:'Player 2',avatarUrl:avatar,total:'1'};const s={...snapshot(),boards:{pies:[row],rotations:[],scraps:[],feeds:[],muffins:[]}};expect(decodeLeaderboard(encodeLeaderboard(s))).toEqual(s)
  const duplicate=encodeLeaderboard(s);duplicate.boards.pies.push(duplicate.boards.pies[0]);expect(()=>decodeLeaderboard(duplicate)).toThrow()
  const bad=encodeLeaderboard(s);bad.boards.pies[0].total=['0',1];expect(()=>decodeLeaderboard(bad)).toThrow()
  const unsorted=encodeLeaderboard(s);unsorted.boards.pies.push({playerId:3,name:'Player 3',avatarUrl:avatar,total:['2',0]});expect(()=>decodeLeaderboard(unsorted)).toThrow()
 })
})

describe('five-stat leaderboard extension',()=>{
 it('publishes and ranks lifetime feeds and fractional huge muffins with the other three totals',async()=>{
  const f=await fixture();try{
   expect((await f.report(totals('10','20','30','12','1.000000000000000000000000000000000000001e+1000'),user)).status).toBe(200)
   const response=await f.report(totals('11','21','31','9','1.000000000000000000000000000000000000002e+1000'),other)
   const raw=await response.json() as {snapshot:{version:number}};expect(raw.snapshot.version).toBe(2)
   const data=decodeLeaderboard(raw.snapshot)
   expect(Object.keys(data.boards)).toHaveLength(5)
   expect(data.boards.feeds.map(row=>row.total)).toEqual(['12','9'])
   expect(data.boards.muffins[0].playerId).toBe(f.ids.get(other))
   f.advance(60000)
   expect((await f.report(totals('1','2','3','1','0.25'),user)).status).toBe(200)
   const row=f.row()!;expect([row.feeds_m,row.feeds_e,row.muffins_m,row.muffins_e]).toEqual(['1',0,'2.5',-1])
  }finally{f.close()}
 })
 it('preserves new stats on a legacy report and rejects partial or malformed v2 reports atomically',async()=>{
  const f=await fixture();try{
   await f.report(totals('1','2','3','123','45.5'));f.advance(60000)
   const legacy=await f.call('POST',{version:1,accountId:user,totals:{pies:['9',0],rotations:['8',0],scraps:['7',0]}})
   expect(legacy.status).toBe(200);let row=f.row()!
   expect([row.pies_m,row.feeds_m,row.feeds_e,row.muffins_m,row.muffins_e]).toEqual(['9','1.23',2,'4.55',1])
   f.advance(60000);const before=f.row()
   for(const invalid of [undefined,['1.5',0],['9.007199254740992',15],['0',1]]){
    const values=encodeLeaderboardTotals(totals('2','3','4','1','6')) as Record<string,unknown>
    if(invalid===undefined)delete values.feeds;else values.feeds=invalid
    expect((await f.call('POST',{version:2,accountId:user,totals:values})).status).toBe(422)
    expect(f.row()).toEqual(before)
   }
   expect((await f.report(totals('2','3','4','5','6'))).status).toBe(200)
   row=f.row()!;expect([row.pies_m,row.rotations_m,row.scraps_m,row.feeds_m,row.muffins_m]).toEqual(['2','3','4','5','6'])
  }finally{f.close()}
 })
 it('derives lifetime totals including spent muffins, rather than balances or current-run earnings',()=>{
  const state=freshState();state.lifetimePies='100';state.lifetimeRotations='200';state.lifetimeScraps='300';state.lifetimeMuffins='400.5';state.muffins='2';state.prestige.feeds=42;state.prestige.earned.muffins='1'
  expect(leaderboardTotals(state)).toEqual(totals('100','200','300','42','400.5'))
 })
 it('retains old public snapshots but requires complete new-format boards and totals',()=>{
  const old={version:1,generatedAt:1000,boards:{pies:[],rotations:[],scraps:[]}}
  expect(decodeLeaderboard(old)).toEqual(snapshot())
  expect(()=>decodeLeaderboard({...old,version:2})).toThrow()
  expect(()=>decodeLeaderboardTotals({pies:['0',0],rotations:['0',0],scraps:['0',0]})).toThrow()
  expect(decodeLeaderboardTotals({pies:['0',0],rotations:['0',0],scraps:['0',0]},1)).toEqual(totals())
  const html=renderToStaticMarkup(<Leaderboards data={snapshot()} loading={false} message="" refreshInSeconds={0} refresh={()=>{}} />)
  expect((html.match(/<h2>/g)||[])).toHaveLength(3)
  expect(html).toContain('Previous Page');expect(html).toContain('Next Page');expect(html).not.toContain('Lifetime Feeds')
 })
})

describe('additive leaderboard migration',()=>{
 it('preserves existing scores and submission timestamps while initializing the two new stats',()=>{
  const db=new DatabaseSync(':memory:')
  try{
   for(const file of ['0001_cloud_saves.sql','0002_player_profiles.sql','0003_leaderboard_stats.sql','0004_progress_reset.sql','0005_reset_retention.sql'])db.exec(readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'))
   db.prepare('INSERT INTO leaderboard_stats(player_id,pies_m,pies_e,rotations_m,rotations_e,scraps_m,scraps_e,updated_at) VALUES(1,?,?,?,?,?,?,?)').run('1.23',1000,'4.56',100,'7.89',10,123456)
   const generation=db.prepare('SELECT generation FROM leaderboard_cache_epoch WHERE id=1').get()!.generation as number
   db.exec(readFileSync(new URL('../migrations/0006_leaderboard_feeds_muffins.sql',import.meta.url),'utf8'))
   expect(db.prepare('SELECT * FROM leaderboard_stats WHERE player_id=1').get()).toMatchObject({pies_m:'1.23',pies_e:1000,rotations_m:'4.56',rotations_e:100,scraps_m:'7.89',scraps_e:10,updated_at:123456,feeds_m:'0',feeds_e:0,muffins_m:'0',muffins_e:0})
   expect(db.prepare('SELECT generation FROM leaderboard_cache_epoch WHERE id=1').get()!.generation).toBe(generation+1)
   expect(db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name IN ('leaderboard_feeds','leaderboard_muffins')").all()).toHaveLength(2)
  }finally{db.close()}
 })
})

it('does not let a delayed older-generation board build replace a newer cache',async()=>{
 let generation=0,hold=true,queries=0,resume!:(value:{results:never[]})=>void
 const blocked=new Promise<{results:never[]}>(resolve=>{resume=resolve})
 const database={prepare:(sql:string)=>sql.includes('SELECT generation')?{first:async()=>({generation})}:{bind:()=>({all:()=>{queries++;return hold?blocked:Promise.resolve({results:[]})}})}}
 const env={SPINNER_DB:database} as unknown as CloudEnv
 const old=leaderboardSnapshot(env,1000)
 for(let i=0;i<5;i++)await Promise.resolve()
 hold=false;generation=1
 const fresh=await leaderboardSnapshot(env,2000)
 resume({results:[]});await old
 expect(await leaderboardSnapshot(env,2001)).toBe(fresh);expect(queries).toBe(10)
})
