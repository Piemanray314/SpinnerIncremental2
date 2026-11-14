import { readFileSync } from 'node:fs'
import {settleAndClaim} from './slotchaHelpers'
import {settleSlotcha} from '../src/game/slotcha'
import {claimSlotcha} from '../src/game/slotchaChoice'
import { createSlot } from '../src/game/entities'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cloudDatabase } from './fixtures/cloudDatabase'
import { handleCloud } from '../server/cloud/handler'
import { hash } from '../server/cloud/http'
import { CLOUD_COOLDOWN_MS } from '../server/cloud/saves'
import { CLOUD_MAX_BYTES } from '../src/services/cloudTypes'
import { acceptSlotcha } from '../src/game/slotcha'
import { UPGRADE } from '../src/content/upgradeIds'
import { freshState, acceptSpin, settleSpin, transact } from '../src/game/engine'
import { encodeSave, decodeSave } from '../src/persistence/codec'
import type { CloudDependencies, CloudEnv } from '../server/cloud/types'
import type { CloudReceipt, CloudSession } from '../src/services/cloudTypes'
import v10 from './fixtures/v10.json'

afterEach(() => vi.restoreAllMocks())
const user = '123456789012345678', other = '223456789012345678', owner = '323456789012345678'
const origin = 'https://spinner.example.test', token = 'a'.repeat(64)
async function fixture() {
  const sql = cloudDatabase(); let now = 10000
  const env: CloudEnv = { SPINNER_DB: sql.db, CLOUD_ORIGIN: origin, DISCORD_CLIENT_ID: '423456789012345678', DISCORD_CLIENT_SECRET: 'test-only-not-a-credential', OWNER_DISCORD_ID: owner }
  const deps: CloudDependencies = { fetch: vi.fn<typeof fetch>(), now: () => now }
  for (const id of [user, other, owner]) sql.sqlite.prepare('INSERT INTO cloud_profiles(discord_id, display_name) VALUES(?,?)').run(id, id === user ? 'Test Player' : 'Other Player')
  await sql.db.prepare('INSERT INTO cloud_sessions VALUES(?1,?2,?3)').bind(await hash(token), user, now + 86400000).run()
  const request = (path: string, body?: unknown, headers: HeadersInit = {}) => new Request(origin + '/api/cloud/' + path, {
    method: body === undefined ? 'GET' : 'POST', headers: { Cookie: '__Host-spinner_session=' + token, Origin: origin, 'X-Spinner-Request': '1', 'Content-Type': 'application/json', ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const call = (path: string, body?: unknown, headers?: HeadersInit) => handleCloud(request(path, body, headers), env, deps)
  const op = (revision = 0) => ({ requestId: crypto.randomUUID(), expectedRevision: revision, accountId: user })
  const row = () => sql.sqlite.prepare('SELECT * FROM cloud_profiles WHERE discord_id=?').get(user)!
  return { ...sql, env, deps, request, call, op, row, advance: (n: number) => { now += n } }
}

describe('Cloudflare D1 snapshot API', () => {
  it('is optional, authenticated, same-origin, no-store, and separate from local play', async () => {
    const f = await fixture()
    try {
      expect(await (await handleCloud(f.request('session'), {}, f.deps)).json()).toEqual({ available: false })
      const status = await f.call('session'), body = await status.json() as CloudSession
      expect(status.headers.get('Cache-Control')).toBe('no-store')
      expect(body).toMatchObject({ available: true, account: { accountId: user, hasSave: false, revision: 0 } })
      expect((await f.call('save', { ...f.op(), snapshot: encodeSave(freshState()) }, { Cookie: '' })).status).toBe(401)
      expect((await f.call('save', {}, { Origin: 'https://wrong.test' })).status).toBe(403)
      expect((await f.call('save', {}, { 'X-Spinner-Request': '' })).status).toBe(403)
      expect((await f.call('save')).status).toBe(405)
      expect((await f.call('unsupported', {})).status).toBe(404)
      expect(f.row().payload).toBeNull(); expect(f.deps.fetch).not.toHaveBeenCalled()
    } finally { f.close() }
  })
  it.each([28,29])('replays legacy canonical receipts after source/manifest migration from %s and rejects altered content', async version => {
    const f=await fixture()
    try {
      const raw={...encodeSave(freshState(1000)),version}
      for(const upgrade of [UPGRADE.stackingTheWheel,UPGRADE.winningFormula]){delete raw.upgrades[upgrade];delete raw.upgradeSpending[upgrade];raw.upgradeCatalog=raw.upgradeCatalog.filter(id=>id!==upgrade)}
      const input={...f.op(),snapshot:raw}
      const canonical=JSON.stringify(input.snapshot)
      f.sqlite.prepare("UPDATE cloud_profiles SET payload=?,cloud_revision=1,last_request_id=?,last_kind='save',last_hash=?,last_expected=0 WHERE discord_id=?").run(canonical,input.requestId,await hash(canonical),user)
      expect((await f.call('save',input)).status).toBe(200)
      expect((await f.call('save',{...input,snapshot:encodeSave(freshState())})).status).toBe(409)
    } finally { f.close() }
  })
  it('atomically saves canonical pending inputs with a shared one-minute cooldown and idempotent retry', async () => {
    const f = await fixture()
    try {
      const state = acceptSpin(freshState(), 1000, () => .3), input = { ...f.op(), snapshot: encodeSave(state) }
      const saved = await f.call('save', input); expect(saved.status).toBe(200)
      const receipt = await saved.json() as CloudReceipt
      expect(receipt.account).toMatchObject({ revision: 1, nextAllowedAt: 70000 })
      expect(decodeSave(JSON.parse(String(f.row().payload)))).toEqual(state)
      expect(JSON.parse(String(f.row().payload))).not.toHaveProperty('last')
      const before = f.row()
      expect((await f.call('save', input)).status).toBe(200); expect(f.row()).toEqual(before)
      expect((await f.call('load', f.op(1))).status).toBe(429); expect(f.row()).toEqual(before)
      expect((await f.call('save', { ...input, snapshot: encodeSave(freshState()) })).status).toBe(409)
      f.advance(59999)
      expect((await f.call('load', f.op(1))).status).toBe(429)
      f.advance(1)
      const loadInput = f.op(1), loaded = await f.call('load', loadInput); expect(loaded.status).toBe(200)
      const download = await loaded.json() as CloudReceipt
      const done = settleSpin(decodeSave(download.snapshot), 3000)
      expect(done.pies).toBe('3'); expect(settleSpin(done, 99999)).toBe(done)
      const after = f.row(); expect((await f.call('load', loadInput)).status).toBe(200); expect(f.row()).toEqual(after)
      expect((await f.call('save', { ...f.op(1), snapshot: encodeSave(done) })).status).toBe(429)
    } finally { f.close() }
  })
  it('enforces concurrent CAS and cooldowns while retaining the previous cloud snapshot', async () => {
    const f = await fixture()
    try {
      const first = encodeSave(freshState()), second = encodeSave(acceptSpin(freshState(), 0, () => .3))
      const responses = await Promise.all([f.call('save', { ...f.op(), snapshot: first }), f.call('save', { ...f.op(), snapshot: second })])
      expect(responses.map(r => r.status).sort()).toEqual([200, 409])
      const original = f.row().payload
      f.advance(CLOUD_COOLDOWN_MS)
      expect((await f.call('save', { ...f.op(1), snapshot: second })).status).toBe(200)
      expect(f.row().backup_payload).toBe(original); expect(f.row().cloud_revision).toBe(2)
      expect((await f.call('save', { ...f.op(1), snapshot: first })).status).toBe(409)
      f.advance(CLOUD_COOLDOWN_MS)
      const loads = await Promise.all([f.call('load', f.op(2)), f.call('load', f.op(2))])
      expect(loads.map(r => r.status).sort()).toEqual([200, 429])
    } finally { f.close() }
  })
  it('authorizes by server session ID, isolates accounts, and only exempts the configured owner', async () => {
    const f = await fixture()
    try {
      expect((await f.call('save', { ...f.op(), accountId: other, snapshot: encodeSave(freshState()) })).status).toBe(409)
      expect(f.row().payload).toBeNull()
      await f.db.prepare('UPDATE cloud_sessions SET discord_id=?1').bind(owner).run()
      const input = { ...f.op(), accountId: owner, snapshot: encodeSave(freshState()) }
      expect((await f.call('save', input)).status).toBe(200)
      expect((await f.call('save', { ...input, requestId: crypto.randomUUID(), expectedRevision: 1 })).status).toBe(200)
      expect((await f.call('session')).status).toBe(200)
      expect(f.row().payload).toBeNull()
      const otherRow = f.sqlite.prepare('SELECT * FROM cloud_profiles WHERE discord_id=?').get(other)!
      expect(otherRow.payload).toBeNull()
    } finally { f.close() }
  })
  it('rejects invalid, unsupported, or oversized saves without consuming cooldown or overwriting records', async () => {
    const f = await fixture()
    try {
      const wire = encodeSave(acceptSpin(freshState(), 0, () => .3)), before = f.row()
      const wrong = structuredClone(wire); wrong.pending!.r[0] = ['9', 0]
      for (const snapshot of [{ ...wire, version: 999 }, wrong, { ...wire, pies: [1, 0] }]) {
        expect((await f.call('save', { ...f.op(), snapshot })).status).toBe(422); expect(f.row()).toEqual(before)
      }
      expect((await f.call('save', { ...f.op(), snapshot: { extra: 'x'.repeat(CLOUD_MAX_BYTES + 5000) } })).status).toBe(413)
      expect((await f.call('load', f.op())).status).toBe(409); expect(f.row()).toEqual(before)
      await f.db.prepare('UPDATE cloud_profiles SET payload=?1 WHERE discord_id=?2').bind(JSON.stringify({ ...wire, version: 999 }), user).run()
      const protectedRow = f.row()
      expect((await f.call('load', f.op())).status).toBe(409)
      expect((await f.call('save', { ...f.op(), snapshot: wire })).status).toBe(409)
      expect(f.row()).toEqual(protectedRow)
      await f.db.prepare('UPDATE cloud_profiles SET payload=?1, backup_payload=?2 WHERE discord_id=?3').bind(JSON.stringify(encodeSave(freshState())), JSON.stringify({ version: 999 }), user).run()
      const protectedBackup = f.row()
      expect((await f.call('save', { ...f.op(), snapshot: wire })).status).toBe(409)
      expect(f.row()).toEqual(protectedBackup)
    } finally { f.close() }
  })
  it('round-trips exact Scraps and removed ownership through Cloud Save/Load',async()=>{
    const f=await fixture()
    try{
      const base=freshState();base.upgrades[UPGRADE.spinningForSlots]=1;base.slots.push(createSlot('s6','pie1'));base.inventory.push('s6');base.nextSlot=7;const state=transact(base,{type:'scrap',kind:'slot',id:'s6'})
      expect((await f.call('save',{...f.op(),snapshot:encodeSave(state)})).status).toBe(200)
      f.advance(CLOUD_COOLDOWN_MS)
      const response=await f.call('load',f.op(1));expect(response.status).toBe(200)
      const loaded=decodeSave((await response.json() as CloudReceipt).snapshot)
      expect(loaded).toEqual(state);expect(loaded.scraps).toBe('1');expect(loaded.inventory).not.toContain('s6')
    }finally{f.close()}
  })
  it('round-trips an accepted Slotcha sequence through D1 without rerolling, double grants or lifetime earnings', async () => {
    const f = await fixture()
    try {
      const state=freshState();state.upgrades[UPGRADE.spinningForSlots]=1
      const pending=acceptSlotcha(acceptSpin(state,1000,()=>.3),1000,()=>.5)
      expect((await f.call('save',{...f.op(),snapshot:encodeSave(pending)})).status).toBe(200)
      f.advance(CLOUD_COOLDOWN_MS)
      const response=await f.call('load',f.op(1));expect(response.status).toBe(200)
      const restored=decodeSave((await response.json() as CloudReceipt).snapshot)
      expect(restored).toEqual(pending)
      const offered=settleSlotcha(restored,16000)
      f.advance(CLOUD_COOLDOWN_MS)
      expect((await f.call('save',{...f.op(1),snapshot:encodeSave(offered)})).status).toBe(200)
      f.advance(CLOUD_COOLDOWN_MS)
      const offerResponse=await f.call('load',f.op(2));expect(offerResponse.status).toBe(200)
      const offeredAgain=decodeSave((await offerResponse.json() as CloudReceipt).snapshot)
      expect(offeredAgain).toEqual(offered);expect(offeredAgain.slots).toHaveLength(5)
      const granted=claimSlotcha(offeredAgain,17000)
      expect(granted.slots).toHaveLength(6);expect(granted.pies).toBe('0');expect(granted.lifetimeRotations).toBe('0')
      expect(settleAndClaim(granted,99999)).toBe(granted)
      const done=settleSpin(granted,3000)
      expect(done.pies).toBe('3');expect(done.slots).toHaveLength(6)
    } finally { f.close() }
  })
  it('preserves both snapshots and cooldown when D1 fails, without exposing technical details', async () => {
    const f = await fixture(), errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const before = f.row(), original = f.db.prepare
      f.db.prepare = sql => { if (sql.startsWith('UPDATE cloud_profiles SET backup_payload')) throw Error('database internal fixture'); return original(sql) }
      const result = await f.call('save', { ...f.op(), snapshot: encodeSave(freshState()) })
      expect(result.status).toBe(503); expect(await result.text()).not.toContain('database internal')
      expect(f.row()).toEqual(before); expect(errorLog).toHaveBeenCalled()
    } finally { f.close() }
  })
})

describe('Discord authorization-code sessions', () => {
  it('uses state, identify-only scope, fixed redirect, HttpOnly cookies and hashed opaque sessions', async () => {
    const f = await fixture()
    try {
      const start = await f.call('login'), auth = new URL(start.headers.get('Location')!)
      expect(auth.origin).toBe('https://discord.com'); expect(auth.searchParams.get('scope')).toBe('identify')
      expect(auth.searchParams.get('redirect_uri')).toBe(origin + '/api/cloud/callback')
      const state = auth.searchParams.get('state')!
      expect(start.headers.get('Set-Cookie')).toContain('HttpOnly; SameSite=Lax'); expect(start.headers.get('Set-Cookie')).toContain('Secure')
      const mockFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'ephemeral-oauth', token_type: 'Bearer' }))).mockResolvedValueOnce(new Response(JSON.stringify({ id: other, username: 'Verified', global_name: 'Verified Player' })))
      f.deps.fetch = mockFetch
      const result = await f.call('callback?state=' + state + '&code=fixture-code', undefined, { Cookie: '__Host-spinner_oauth=' + state })
      expect(result.status).toBe(303); expect(result.headers.get('Location')).toBe(origin + '/?cloud=signed-in')
      const sessionCookie = result.headers.get('Set-Cookie')!, opaque = /__Host-spinner_session=([a-f0-9]{64})/.exec(sessionCookie)![1]
      const stored = f.sqlite.prepare('SELECT * FROM cloud_sessions WHERE token_hash=?').get(await hash(opaque))!
      expect(stored.discord_id).toBe(other); expect(stored.token_hash).not.toBe(opaque)
      expect(JSON.stringify(stored)).not.toContain('ephemeral-oauth')
      expect(mockFetch.mock.calls[0][1]?.body?.toString()).toContain('grant_type=authorization_code')
      expect((await f.call('session', undefined, { Cookie: '__Host-spinner_session=' + opaque })).status).toBe(200)
      expect((await f.call('logout', {}, { Cookie: '__Host-spinner_session=' + opaque })).status).toBe(200)
      expect(f.sqlite.prepare('SELECT * FROM cloud_sessions WHERE token_hash=?').get(await hash(opaque))).toBeUndefined()
    } finally { f.close() }
  })
  it('refuses missing/wrong OAuth state without exchanging a code, and expires sessions', async () => {
    const f = await fixture()
    try {
      const result = await f.call('callback?state=' + 'b'.repeat(64) + '&code=fixture', undefined, { Cookie: '__Host-spinner_oauth=' + 'c'.repeat(64) })
      expect(result.status).toBe(303); expect(f.deps.fetch).not.toHaveBeenCalled()
      f.advance(86400000)
      const session = await (await f.call('session')).json()
      expect(session).toEqual({ available: true, account: null })
    } finally { f.close() }
  })
})

describe('approved cloud development reset boundary',()=>{
 it('refuses discarded uploads and loads without changing cooldown, then archives the old payload on an explicit current Save',async()=>{
  const f=await fixture()
  try{
   const previous=v10.pending,raw=JSON.stringify(previous)
   expect((await f.call('save',{...f.op(),snapshot:previous})).status).toBe(422)
   await f.db.prepare('UPDATE cloud_profiles SET payload=?1, cloud_revision=1 WHERE discord_id=?2').bind(raw,user).run()
   expect((await f.call('load',f.op(1))).status).toBe(409);expect(f.row().next_allowed_at).toBe(0);expect(f.row().payload).toBe(raw)
   expect((await f.call('preview')).status).toBe(200)
   const current=freshState(1000)
   expect((await f.call('save',{...f.op(1),snapshot:encodeSave(current)})).status).toBe(200)
   expect(f.row().backup_payload).toBe(raw);f.advance(CLOUD_COOLDOWN_MS)
   const response=await f.call('load',f.op(2));expect(response.status).toBe(200);expect(decodeSave((await response.json() as CloudReceipt).snapshot)).toEqual(current)
  }finally{f.close()}
 })
})

it('rejects future cloud clocks before mutations and accepts old/legacy reports with server receipt times',async()=>{const f=await fixture();try{const input={...f.op(),snapshot:encodeSave(freshState())};expect((await f.call('save',{...input,reportedAt:310001})).status).toBe(422);expect(f.row().payload).toBeNull();expect((await f.call('save',{...input,reportedAt:0})).status).toBe(200);expect(f.row().saved_at).toBe(10000);f.advance(-9000);expect((await f.call('save',{...input,reportedAt:1})).status).toBe(200)}finally{f.close()}})

describe('cloud upgrade catalog compatibility',()=>{
 it('uses the same manifest reconciliation for save/load and preserves purchased levels and actual payments',async()=>{
  const f=await fixture();try{
   const s=freshState();s.guide.step=12;s.pies=s.lifetimePies='1000';const bought=transact(s,{type:'buy-global',upgradeId:UPGRADE.tastyPies,mode:1}),wire=encodeSave(bought)
   wire.upgradeCatalog=wire.upgradeCatalog.filter(id=>id!==UPGRADE.autospinInterval)
   delete(wire.upgrades as Partial<typeof wire.upgrades>)[UPGRADE.autospinInterval];delete(wire.upgradeSpending as Partial<typeof wire.upgradeSpending>)[UPGRADE.autospinInterval]
   expect((await f.call('save',{...f.op(),snapshot:wire})).status).toBe(200)
   const stored=JSON.parse(String(f.row().payload));expect(stored.upgradeCatalog).toContain(UPGRADE.autospinInterval)
   expect(decodeSave(stored).upgrades[UPGRADE.tastyPies]).toBe(1);expect(decodeSave(stored).upgradeSpending[UPGRADE.tastyPies]).toEqual({pies:'5'})
   f.advance(CLOUD_COOLDOWN_MS);const loaded=await f.call('load',f.op(1));expect(loaded.status).toBe(200)
   const result=decodeSave((await loaded.json() as CloudReceipt).snapshot);expect(result.upgrades[UPGRADE.tastyPies]).toBe(1);expect(result.upgrades[UPGRADE.autospinInterval]).toBe(0)
  }finally{f.close()}
 })
 it('rejects missing listed upgrade records without overwriting an existing cloud snapshot',async()=>{
  const f=await fixture();try{
   const wire=encodeSave(freshState()),original=JSON.stringify(wire);f.sqlite.prepare('UPDATE cloud_profiles SET payload=? WHERE discord_id=?').run(original,user)
   delete(wire.upgrades as Partial<typeof wire.upgrades>)[UPGRADE.autospinInterval]
   expect((await f.call('save',{...f.op(),snapshot:wire})).status).toBe(422);expect(f.row().payload).toBe(original);expect(f.row().cloud_revision).toBe(0)
  }finally{f.close()}
 })
 it('leaves stored unknown-ID snapshots and cooldowns untouched when an older catalog cannot load them',async()=>{
  const f=await fixture();try{
   const wire=encodeSave(freshState());wire.upgradeCatalog.push('001999' as typeof UPGRADE.autospinInterval);Object.assign(wire.upgrades,{'001999':2});Object.assign(wire.upgradeSpending,{'001999':{p:['5',0]}})
   const original=JSON.stringify(wire);f.sqlite.prepare('UPDATE cloud_profiles SET payload=? WHERE discord_id=?').run(original,user)
   expect((await f.call('load',f.op())).status).toBe(409);expect(f.row().payload).toBe(original);expect(f.row().next_allowed_at).toBe(0)
  }finally{f.close()}
 })
})


describe('cloud comparison and new-device transfers', () => {
  it('previews current currencies without consuming cooldown or exposing the payload', async () => {
    const f = await fixture()
    try {
      expect(await (await f.call('preview')).json()).toMatchObject({account:{hasSave:false},currencies:null})
      const state = freshState(); state.pies = state.lifetimePies = '123'; state.scraps = state.lifetimeScraps = '45'
      expect((await f.call('save',{...f.op(),snapshot:encodeSave(state)})).status).toBe(200)
      const before = f.row()
      const preview = await (await f.call('preview')).json()
      expect(preview).toMatchObject({account:{revision:1,savedAt:10000},currencies:{pies:'123',scraps:'45',rotations:'0',muffins:'0'}})
      expect(preview).not.toHaveProperty('snapshot'); expect(f.row()).toEqual(before)
      expect((await f.call('load',f.op(1))).status).toBe(429)
      expect((await f.call('preview',undefined,{Cookie:''})).status).toBe(401)
      f.advance(CLOUD_COOLDOWN_MS)
      expect((await f.call('save',{...f.op(1),snapshot:encodeSave(state)})).status).toBe(200)
      expect((await f.call('load',f.op(1))).status).toBe(409)
    } finally {f.close()}
  })
  it.each([true,false])('resets cooldown only without an existing valid session (existing=%s)', async existing => {
    const f = await fixture()
    try {
      const input={...f.op(),snapshot:encodeSave(freshState())}
      expect((await f.call('save',input)).status).toBe(200)
      const state='b'.repeat(64)
      f.deps.fetch=vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json({access_token:'fixture',token_type:'Bearer'})).mockResolvedValueOnce(Response.json({id:user,username:'Fixture'}))
      const result=await f.call('callback?state='+state+'&code=fixture',undefined,{Cookie:'__Host-spinner_oauth='+state+(existing?'; __Host-spinner_session='+token:'')})
      expect(result.status).toBe(303)
      const opaque=/__Host-spinner_session=([a-f0-9]{64})/.exec(result.headers.get('Set-Cookie')!)![1]
      const headers={Cookie:'__Host-spinner_session='+opaque}
      expect((await (await f.call('session',undefined,headers)).json()).account.nextAllowedAt).toBe(existing?10000+CLOUD_COOLDOWN_MS:0)
      expect((await f.call('load',f.op(1),headers)).status).toBe(existing?429:200)
      expect(f.row().payload).toBe(JSON.stringify(input.snapshot))
    } finally {f.close()}
  })
})


it('shortens existing cloud cooldowns to one minute without changing saved progress or retries', async () => {
  const f = await fixture()
  try {
    expect((await f.call('save', {...f.op(), snapshot: encodeSave(freshState())})).status).toBe(200)
    f.sqlite.prepare('UPDATE cloud_profiles SET next_allowed_at = ? WHERE discord_id = ?').run(3610000, user)
    const before = f.row()
    f.sqlite.exec(readFileSync(new URL('../migrations/0007_cloud_cooldown_minute.sql', import.meta.url), 'utf8'))
    expect(f.row()).toEqual({...before, next_allowed_at: 70000})
    f.advance(59999)
    expect((await f.call('load', f.op(1))).status).toBe(429)
    f.advance(1)
    expect((await f.call('load', f.op(1))).status).toBe(200)
  } finally { f.close() }
})
