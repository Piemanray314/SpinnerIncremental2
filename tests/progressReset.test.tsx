import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createHash } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import { cloudDatabase } from './fixtures/cloudDatabase'
import { handleCloud } from '../server/cloud/handler'
import { hash } from '../server/cloud/http'
import { piAnswer, PI_LAST_START, randomPiStart } from '../server/cloud/pi'
import { PI_DIGITS } from '../server/data/piDigits'
import { leaderboardSnapshot } from '../server/cloud/leaderboards'
import { freshState } from '../src/game/engine'
import { SaveRepository } from '../src/persistence/repository'
import { decodeSave, encodeSave } from '../src/persistence/codec'
import { finishProgressReset, prepareProgressReset, readResetIntent, RESET_INTENT } from '../src/persistence/progressReset'
import { resetCurrentProgress, resumeProgressReset } from '../src/runtime/progressReset'
import { CloudRequestError } from '../src/services/cloudApi'
import { localProgressEpoch, rememberProgressEpoch } from '../src/services/progressEpoch'
import { ResetProgress } from '../src/ui/ResetProgress'
import { CloudAccountContext } from '../src/ui/cloudAccountContext'
import type { CloudEnv } from '../server/cloud/types'
import type { ResetChallenge, ResetReceipt } from '../src/services/progressResetApi'
vi.mock('../src/runtime/browser', () => ({ game: { getSnapshot: vi.fn() }, startBrowserRuntime: vi.fn(), stopBrowserRuntime: vi.fn() }))
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })
const user='123456789012345678', other='223456789012345678', origin='https://spinner.example.test'
async function serverFixture() {
  const f=cloudDatabase(),token='a'.repeat(64);let now=10000
  const env:CloudEnv={SPINNER_DB:f.db,CLOUD_ORIGIN:origin,DISCORD_CLIENT_ID:'423456789012345678',DISCORD_CLIENT_SECRET:'fixture',OWNER_DISCORD_ID:other}
  for(const account of [user,other])f.sqlite.prepare('INSERT INTO cloud_profiles(discord_id,display_name,payload,backup_payload,cloud_revision,next_allowed_at) VALUES(?,?,?,?,?,?)').run(account,'Provider','private current','private backup',4,500000)
  await f.db.prepare('INSERT INTO cloud_sessions VALUES(?1,?2,?3)').bind(await hash(token),user,99999999).run()
  const call=(route:string,body:unknown,headers:Record<string,string>={})=>handleCloud(new Request(origin+'/api/cloud/'+route,{method:'POST',headers:{Origin:origin,'X-Spinner-Request':'1','Content-Type':'application/json',Cookie:'__Host-spinner_session='+token,...headers},body:JSON.stringify(body)}),env,{fetch:vi.fn(),now:()=>now})
  const challenge=async(accountId:string|null=user,headers:Record<string,string>={})=>{
    const response=await call('reset-challenge',{accountId},headers)
    expect(response.status).toBe(200)
    return (await response.json() as {challenge:ResetChallenge}).challenge
  }
  const row=()=>f.sqlite.prepare('SELECT * FROM cloud_profiles WHERE discord_id=?').get(user)!
  return {...f,env,call,challenge,row,advance:(ms:number)=>{now+=ms}}
}
it('requires account refresh after session expiry before offering an explicitly local reset',async()=>{
 const f=await serverFixture()
 try{
  const before=f.row()
  f.sqlite.prepare('UPDATE cloud_sessions SET expires_at=0').run()
  const rejected=await f.call('reset-challenge',{accountId:user})
  expect(rejected.status).toBe(409)
  expect(await rejected.json()).toMatchObject({error:{code:'account_changed'}})
  const session=await handleCloud(new Request(origin+'/api/cloud/session',{headers:{Cookie:'__Host-spinner_session='+'a'.repeat(64)}}),f.env,{fetch:vi.fn(),now:()=>10000})
  expect(await session.json()).toMatchObject({available:true,account:null})
  expect((await f.challenge(null)).accountId).toBeNull()
  expect(f.row()).toEqual(before)
 }finally{f.close()}
})
describe('million-digit pi dataset and indexing',()=>{
  it('stores exactly one million verified digits with the leading 3 as digit one',()=>{
    expect(PI_DIGITS).toHaveLength(1000000);expect(PI_DIGITS).toMatch(/^\d+$/)
    expect(createHash('sha256').update(PI_DIGITS).digest('hex')).toBe('387877db67fdddbde761c053c4376e0b411b10fd2b126fd8b1249963cb628877')
    expect(piAnswer(1)).toBe('3141592653');expect(piAnswer(2)).toBe('1415926535')
    expect(piAnswer(PI_LAST_START)).toBe(PI_DIGITS.slice(-10))
    for(const index of [0,999992,1000000,1.5,NaN])expect(()=>piAnswer(index)).toThrow()
  })
  it('samples both boundaries without modulo bias',()=>{
    expect(randomPiStart(()=>0)).toBe(1);expect(randomPiStart(()=>999990)).toBe(999991)
    const values=[0xffffffff,9];expect(randomPiStart(()=>values.shift()!)).toBe(10)
  })
})
describe('server-verified irreversible progress reset',()=>{
  it('never exposes the pi answer and does not erase anything while checking or cancelling',async()=>{
    const f=await serverFixture();try{
      const before=f.row(),c=await f.challenge(),correct=piAnswer(c.start)
      expect(c.end).toBe(c.start+9);expect(JSON.stringify(c)).not.toContain('answer')
      expect(await(await f.call('reset-verify',{accountId:user,id:c.id,answer:correct})).json()).toEqual({valid:true})
      const wrong=correct[0]==='0'?'1'+correct.slice(1):'0'+correct.slice(1)
      expect(await(await f.call('reset-verify',{accountId:user,id:c.id,answer:wrong})).json()).toEqual({valid:false})
      expect((await f.call('reset',{accountId:user,id:c.id,answer:wrong})).status).toBe(422)
      expect(f.row()).toEqual(before)
      expect(f.sqlite.prepare('SELECT used_at FROM progress_reset_challenges WHERE id=?').get(c.id)!.used_at).toBeNull()
    }finally{f.close()}
  })
  it('erases current/backup cloud saves and leaderboard position atomically, preserving identity and other accounts',async()=>{
    const f=await serverFixture();try{
      const c=await f.challenge(),player=f.sqlite.prepare('SELECT * FROM player_profiles WHERE discord_id=?').get(user)!
      f.sqlite.prepare('UPDATE player_profiles SET name=?,name_key=?,name_changed_at=? WHERE discord_id=?').run('Named Player','named player',123,user)
      f.sqlite.prepare('INSERT INTO leaderboard_stats(player_id,pies_m,pies_e,rotations_m,rotations_e,scraps_m,scraps_e,updated_at) VALUES(?,?,?,?,?,?,?,?)').run(player.player_id,'9',100,'3',5,'1',2,100)
      const mirror={...f.env,SPINNER_DB:{prepare:f.db.prepare,batch:f.db.batch}}
      expect((await leaderboardSnapshot(mirror,10000)).boards.pies).toHaveLength(1)
      const otherBefore=f.sqlite.prepare('SELECT * FROM cloud_profiles WHERE discord_id=?').get(other)
      const response=await f.call('reset',{accountId:user,id:c.id,answer:piAnswer(c.start)}),receipt=await response.json() as ResetReceipt
      expect(response.status).toBe(200);expect(receipt.account).toMatchObject({hasSave:false,revision:5,progressEpoch:1,playerId:player.player_id,displayName:'Named Player'})
      expect(f.row()).toMatchObject({payload:null,backup_payload:null,cloud_revision:5,progress_epoch:1,next_allowed_at:0,last_request_id:null})
      expect(f.sqlite.prepare('SELECT * FROM player_profiles WHERE discord_id=?').get(user)).toMatchObject({player_id:player.player_id,name:'Named Player',name_changed_at:123,avatar_url:player.avatar_url})
      expect(f.sqlite.prepare('SELECT * FROM cloud_profiles WHERE discord_id=?').get(other)).toEqual(otherBefore)
      expect(f.sqlite.prepare('SELECT COUNT(*) AS n FROM cloud_sessions').get()!.n).toBe(1)
      expect((await leaderboardSnapshot(mirror,10001)).boards.pies).toHaveLength(0)
      expect((await f.call('leaderboards',{version:1,accountId:user,totals:{pies:['9',100],rotations:['1',0],scraps:['0',0]}})).status).toBe(409)
      expect((await f.call('leaderboards',{version:1,accountId:user,progressEpoch:1,totals:{pies:['2',0],rotations:['1',0],scraps:['0',0]}})).status).toBe(200)
    }finally{f.close()}
  })
  it('retries the same confirmed challenge without erasing newly saved data or incrementing twice',async()=>{
    const f=await serverFixture();try{
      const c=await f.challenge(),input={accountId:user,id:c.id,answer:piAnswer(c.start)}
      expect((await f.call('reset',input)).status).toBe(200)
      f.sqlite.prepare('UPDATE cloud_profiles SET payload=?,cloud_revision=6 WHERE discord_id=?').run('new progress',user)
      f.advance(999999)
      expect((await f.call('reset',input)).status).toBe(200)
      expect(f.row()).toMatchObject({payload:'new progress',cloud_revision:6,progress_epoch:1})
    }finally{f.close()}
  })
  it('serializes concurrent confirmations and prevents a second challenge from resetting the new generation',async()=>{
    const f=await serverFixture();try{
      const a=await f.challenge(),b=await f.challenge(),input={accountId:user,id:a.id,answer:piAnswer(a.start)}
      const responses=await Promise.all([f.call('reset',input),f.call('reset',input)])
      expect(responses.map(r=>r.status)).toEqual([200,200]);expect(f.row().progress_epoch).toBe(1)
      expect((await f.call('reset',{accountId:user,id:b.id,answer:piAnswer(b.start)})).status).toBe(409)
      expect(f.row().progress_epoch).toBe(1)
    }finally{f.close()}
  })
  it('fences a leaderboard write that was already in flight when the reset committed',async()=>{
    const f=await serverFixture();try{
      const c=await f.challenge(),original=f.db.prepare.bind(f.db)
      const intercept=vi.spyOn(f.db,'prepare').mockImplementation(sql=>{
        if(sql.startsWith('INSERT INTO leaderboard_stats')){intercept.mockRestore();f.sqlite.prepare('UPDATE progress_reset_challenges SET used_at=10000 WHERE id=?').run(c.id)}
        return original(sql)
      })
      const response=await f.call('leaderboards',{version:1,accountId:user,progressEpoch:0,totals:{pies:['9',100],rotations:['1',0],scraps:['0',0]}})
      expect(response.status).toBe(409);expect(f.row().progress_epoch).toBe(1)
      expect(f.sqlite.prepare('SELECT COUNT(*) AS n FROM leaderboard_stats').get()!.n).toBe(0)
    }finally{f.close()}
  })
  it('rolls back challenge consumption and all erasure when any SQL step fails',async()=>{
    const f=await serverFixture();try{
      const c=await f.challenge(),before=f.row()
      f.sqlite.exec("CREATE TRIGGER fixture_fail_reset BEFORE UPDATE ON cloud_profiles BEGIN SELECT RAISE(ABORT,'fixture failure'); END")
      vi.spyOn(console,'error').mockImplementation(()=>{})
      expect((await f.call('reset',{accountId:user,id:c.id,answer:piAnswer(c.start)})).status).toBe(503)
      expect(f.row()).toEqual(before);expect(f.sqlite.prepare('SELECT used_at FROM progress_reset_challenges WHERE id=?').get(c.id)!.used_at).toBeNull()
    }finally{f.close()}
  })
  it('rejects stale cloud revisions, expired challenges, account changes, and cross-origin posts',async()=>{
    const f=await serverFixture();try{
      const c=await f.challenge(),input={accountId:user,id:c.id,answer:piAnswer(c.start)}
      expect((await f.call('reset',input,{Origin:'https://evil.test'})).status).toBe(403)
      expect((await f.call('reset',{...input,accountId:other})).status).toBe(409)
      expect((await f.call('reset',input,{Cookie:''})).status).toBe(409)
      f.sqlite.prepare('UPDATE cloud_profiles SET cloud_revision=5 WHERE discord_id=?').run(user)
      expect((await f.call('reset',input)).status).toBe(409);expect(f.row().payload).toBe('private current')
      const next=await f.challenge();f.advance(600000)
      expect((await f.call('reset',{accountId:user,id:next.id,answer:piAnswer(next.start)})).status).toBe(409)
      expect(f.row().payload).toBe('private current')
    }finally{f.close()}
  })
  it('reports missing reset schema as a server setup problem, without suggesting repeated cloud retries',async()=>{
    const f=await serverFixture();try{
      f.sqlite.exec('DROP TABLE progress_reset_challenges');vi.spyOn(console,'error').mockImplementation(()=>{})
      const before=f.row(),response=await f.call('reset-challenge',{accountId:user}),body=await response.json() as {error:{code:string;message:string}}
      expect(response.status).toBe(503);expect(body.error.code).toBe('reset_unavailable')
      expect(body.error.message).toContain('contact the game owner');expect(body.error.message).not.toContain('Retry the same action')
      expect(f.row()).toEqual(before)
    }finally{f.close()}
  })
  it('allows signed-out local-only confirmation without erasing any server profile',async()=>{
    const f=await serverFixture();try{
      const before=f.row(),c=await f.challenge(null,{Cookie:''})
      const response=await f.call('reset',{accountId:null,id:c.id,answer:piAnswer(c.start)},{Cookie:''})
      expect(await response.json()).toEqual({resetId:c.id,account:null});expect(f.row()).toEqual(before)
    }finally{f.close()}
  })
})
const input={accountId:null,id:'00000000-0000-4000-8000-000000000001',answer:'3141592653'}
async function localFixture(){
  const factory=new IDBFactory(),repo=new SaveRepository(factory),state=freshState(1000)
  state.pies=state.lifetimePies='9999';await repo.save(state,null)
  const db=await new Promise<IDBDatabase>(resolve=>{const r=factory.open('spinner-incremental-local',1);r.onsuccess=()=>resolve(r.result)})
  const read=(key:string)=>new Promise<unknown>(resolve=>{const r=db.transaction('saves').objectStore('saves').get(key);r.onsuccess=()=>resolve(r.result)})
  const put=(key:string,value:unknown)=>new Promise<void>(resolve=>{const tx=db.transaction('saves','readwrite');tx.objectStore('saves').put(value,key);tx.oncomplete=()=>resolve()})
  return{factory,repo,state,db,read,put,close:()=>{repo.close();db.close()}}
}
describe('durable local reset and interrupted completion',()=>{
  it('completes both real server erasure and local reset after a committed response is lost',async()=>{
    const f=await localFixture(),server=await serverFixture();try{
      const challenge=await server.challenge(),resetInput={accountId:user,id:challenge.id,answer:piAnswer(challenge.start)}
      await prepareProgressReset(f.factory,resetInput,0,2000)
      let lost=true
      const commit=async()=>{const response=await server.call('reset',resetInput);expect(response.status).toBe(200);const receipt=await response.json() as ResetReceipt;if(lost){lost=false;throw Error('response lost after commit')}return receipt}
      await expect(resumeProgressReset(f.factory,commit)).rejects.toThrow('awaiting completion')
      expect(server.row()).toMatchObject({payload:null,backup_payload:null,progress_epoch:1})
      expect(decodeSave(await f.read('current')).pies).toBe('9999')
      await resumeProgressReset(f.factory,commit)
      expect(server.row().progress_epoch).toBe(1);expect(decodeSave(await f.read('current')).pies).toBe('0')
      expect(await readResetIntent(f.factory)).toBeNull()
    }finally{f.close();server.close()}
  })
  it('keeps progress intact until server confirmation, then erases every recovery/archive and starts clean',async()=>{
    const f=await localFixture();try{
      await f.put('pre-cloud-load',{private:'old save'});await f.put('quarantine',{private:'older save'})
      await prepareProgressReset(f.factory,input,0,2000)
      expect(decodeSave(await f.read('current')).pies).toBe('9999')
      await resumeProgressReset(f.factory,async()=>({resetId:input.id,account:null}),()=>3000)
      expect(decodeSave(await f.read('current'))).toEqual({...freshState(2000),revision:1})
      expect(await f.read('backup')).toEqual(await f.read('current'))
      expect(await f.read('pre-cloud-load')).toBeUndefined();expect(await f.read('quarantine')).toBeUndefined();expect(await f.read(RESET_INTENT)).toBeUndefined()
      expect(await f.read('checkpoint-recent')).toMatchObject({save:encodeSave({...freshState(2000),revision:1})})
    }finally{f.close()}
  })
  it('preserves the durable marker on a lost response and completes idempotently on reload',async()=>{
    const f=await localFixture();try{
      await prepareProgressReset(f.factory,input,0,2000)
      await expect(resumeProgressReset(f.factory,async()=>{throw Error('response lost')})).rejects.toThrow('awaiting completion')
      expect(await readResetIntent(f.factory)).not.toBeNull();expect(decodeSave(await f.read('current')).pies).toBe('9999')
      const commit=vi.fn(async()=>({resetId:input.id,account:null}))
      await resumeProgressReset(f.factory,commit)
      expect(commit).toHaveBeenCalledWith(input,expect.any(AbortSignal));expect(decodeSave(await f.read('current')).pies).toBe('0')
      expect(await resumeProgressReset(f.factory,commit)).toBeNull();expect(commit).toHaveBeenCalledOnce()
    }finally{f.close()}
  })
  it('rolls back a failed local write after server confirmation and retains its retry marker',async()=>{
    const f=await localFixture();try{
      const intent=await prepareProgressReset(f.factory,input,0,2000),original=IDBObjectStore.prototype.put
      const fault=vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value,key){if(key==='backup')throw Error('disk fixture');return original.call(this,value,key)})
      await expect(finishProgressReset(f.factory,intent,3000)).rejects.toThrow('disk fixture');fault.mockRestore()
      expect(await f.read(RESET_INTENT)).toBeDefined();expect(decodeSave(await f.read('current')).pies).toBe('9999')
      await resumeProgressReset(f.factory,async()=>({resetId:input.id,account:null}));expect(decodeSave(await f.read('current')).pies).toBe('0')
    }finally{f.close()}
  })
  it('abandons only a reset that the server proves never committed',async()=>{
    const f=await localFixture();try{
      await prepareProgressReset(f.factory,input,0,2000)
      await expect(resumeProgressReset(f.factory,async()=>{throw new CloudRequestError('reset_conflict','Changed')})).rejects.toThrow('Changed')
      expect(await f.read(RESET_INTENT)).toBeUndefined();expect(decodeSave(await f.read('current')).pies).toBe('9999')
    }finally{f.close()}
  })
  it('refuses stale local revisions and drains gameplay before obtaining exclusive reset control',async()=>{
    const f=await localFixture();try{
      await expect(prepareProgressReset(f.factory,input,1,2000)).rejects.toThrow('changed')
      const events:string[]=[],commit=vi.fn(async()=>{events.push('server');return{resetId:input.id,account:null}})
      const runtime={snapshot:()=>({mode:'active',busy:false,state:f.state}),stop:async()=>{events.push('stop')},start:async()=>{events.push('start')},exclusive:async<T,>(work:()=>Promise<T>)=>{events.push('lock');return work()}}
      await resetCurrentProgress(runtime,f.factory,input,new AbortController().signal,commit)
      expect(events).toEqual(['stop','lock','server','start']);expect(decodeSave(await f.read('current')).pies).toBe('0')
    }finally{f.close()}
  })
})
describe('local score generation across devices and reset recovery',()=>{
  function storage(){const values=new Map<string,string>();return{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value)}}}
  it('does not silently rebind old browser progress after a server reset or session refresh',()=>{
    const s=storage();expect(localProgressEpoch(s,user,0,false)).toBe(0)
    expect(localProgressEpoch(s,user,1,false)).toBe(0)
    rememberProgressEpoch(s,user,1);expect(localProgressEpoch(s,user,1,false)).toBe(1)
  })
  it('allows genuinely clean local progress to join the current generation',()=>{
    const s=storage();expect(localProgressEpoch(s,user,2,true)).toBe(2)
    expect(localProgressEpoch(s,user,2,false)).toBe(2)
    expect(localProgressEpoch(storage(),user,2,false)).toBe(0)
  })
  it('keeps public-cache/metadata failures separate from reset completion and fails closed for old scores',()=>{
    const s={getItem:()=>{throw Error('blocked')},setItem:()=>{throw Error('blocked')}}
    expect(()=>rememberProgressEpoch(s,user,1)).not.toThrow()
    expect(localProgressEpoch(s,user,1,false)).toBe(0)
    expect(localProgressEpoch(s,user,1,true)).toBe(1)
  })
})
describe('reset settings copy and initial confirmation controls',()=>{
  it('shows the exact warning, the signed-out scope, and a disabled Confirm before verification',()=>{
    const noop=async()=>{},html=renderToStaticMarkup(createElement(CloudAccountContext.Provider,{value:{session:{available:true,account:null},refresh:noop,signOut:noop,clearAccount:()=>{},updateAccount:()=>{}}},createElement(ResetProgress,{disabled:false})))
    expect(html).toContain('Do you want to reset ALL progress? This will wipe all data, including cloud saves, and is irreversible.')
    expect(html).toContain('Signed out: only this browser will reset.');expect(html).toContain('type="submit" disabled="">Confirm')
    expect(html).toContain('>Cancel</button>')
  })
})

it('bounds challenge issuance and prunes only acknowledged completed receipts',async()=>{const f=await serverFixture();try{
 const first=await f.challenge(),input={accountId:user,id:first.id,answer:piAnswer(first.start)}
 expect((await f.call('reset-ack',input)).status).toBe(409)
 expect((await f.call('reset',input)).status).toBe(200)
 expect((await f.call('reset-ack',input)).status).toBe(200)
 const second=await f.challenge(),unacked={accountId:user,id:second.id,answer:piAnswer(second.start)}
 expect((await f.call('reset',unacked)).status).toBe(200)
 for(let i=0;i<8;i++)await f.challenge()
 expect((await f.call('reset-challenge',{accountId:user})).status).toBe(429)
 f.sqlite.prepare('UPDATE cloud_sessions SET expires_at=?').run(9999999999)
 f.advance(31*24*60*60*1000);await f.challenge()
 expect(f.sqlite.prepare('SELECT id FROM progress_reset_challenges WHERE id=?').get(first.id)).toBeUndefined()
 expect(f.sqlite.prepare('SELECT used_at FROM progress_reset_challenges WHERE id=?').get(second.id)?.used_at).not.toBeNull()
 expect((await f.call('reset',unacked)).status).toBe(200)
}finally{f.close()}})
