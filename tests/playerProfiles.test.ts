import { afterEach, describe, expect, it, vi } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { cloudDatabase } from './fixtures/cloudDatabase'
import { handleCloud } from '../server/cloud/handler'
import { hash } from '../server/cloud/http'
import { discordAvatar, readProfile } from '../server/cloud/players'
import { NAME_CHANGE_MS } from '../src/services/playerProfile'
import type { CloudDependencies, CloudEnv } from '../server/cloud/types'
import type { CloudReceipt } from '../src/services/cloudTypes'
afterEach(() => vi.restoreAllMocks())
const owner = '323456789012345678', a = '123456789012345678', b = '223456789012345678', c = '423456789012345678'
const origin = 'https://game.example.test'
async function fixture() {
  const sql = cloudDatabase(); let now = 10000
  const env: CloudEnv = { SPINNER_DB: sql.db, CLOUD_ORIGIN: origin, DISCORD_CLIENT_ID: '523456789012345678', DISCORD_CLIENT_SECRET: 'fixture-only', OWNER_DISCORD_ID: owner }
  const deps: CloudDependencies = { fetch: vi.fn<typeof fetch>(), now: () => now }
  const tokens = new Map<string, string>()
  for (const [i, id] of [owner, a, b, c].entries()) {
    const token = (i + 1).toString().repeat(64); tokens.set(id, token)
    sql.sqlite.prepare('INSERT INTO cloud_profiles(discord_id,display_name) VALUES(?,?)').run(id, 'Discord Provider Name')
    await sql.db.prepare('INSERT INTO cloud_sessions VALUES(?1,?2,?3)').bind(await hash(token), id, now + 7 * NAME_CHANGE_MS).run()
  }
  const call = (id: string, path = 'session', body?: unknown, cookie?: string) => handleCloud(new Request(origin + '/api/cloud/' + path, { method: body === undefined ? 'GET' : 'POST', headers: { Origin: origin, 'X-Spinner-Request': '1', 'Content-Type': 'application/json', Cookie: cookie ?? '__Host-spinner_session=' + tokens.get(id) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }), env, deps)
  const rename = (id: string, name: string) => call(id, 'profile', { accountId: id, name })
  return { ...sql, env, deps, call, rename, tokens, advance: (ms: number) => { now += ms }, now: () => now }
}
describe('persistent numeric player identity', () => {
  it('reserves owner 1, allocates others 2/3/4 and never consumes an ID on a repeated lookup', async () => {
    const f = await fixture()
    try {
      const first = await readProfile(f.env, a), second = await readProfile(f.env, b), lastOwner = await readProfile(f.env, owner)
      expect([first.player_id, second.player_id, lastOwner.player_id]).toEqual([2, 3, 1])
      expect([first.player_name, second.player_name, lastOwner.player_name]).toEqual(['Player 2', 'Player 3', 'Player 1'])
      for (let i = 0; i < 3; i++) expect((await readProfile(f.env, a)).player_id).toBe(2)
      expect((await readProfile(f.env, c)).player_id).toBe(4)
      expect(f.sqlite.prepare("SELECT seq FROM sqlite_sequence WHERE name='player_profiles'").get()!.seq).toBe(4)
    } finally { f.close() }
  })
  it('allocates concurrent registrations uniquely and does not reuse deleted numbers', async () => {
    const f = await fixture()
    try {
      const profiles = await Promise.all([readProfile(f.env, a), readProfile(f.env, b), readProfile(f.env, a)])
      expect(profiles.map(p => p.player_id)).toEqual([2, 3, 2])
      f.sqlite.prepare('DELETE FROM player_profiles WHERE discord_id=?').run(b)
      expect((await readProfile(f.env, c)).player_id).toBe(4)
      expect((await readProfile(f.env, owner)).player_id).toBe(1)
    } finally { f.close() }
  })
  it('does not allow an assigned Discord identity to be overwritten by owner reconfiguration', async () => {
    const f = await fixture()
    try {
      await readProfile(f.env, owner)
      expect(() => f.sqlite.prepare('UPDATE player_profiles SET discord_id=? WHERE player_id=1').run(a)).toThrow(/cannot be changed/)
      expect((await readProfile(f.env, owner)).discord_id).toBe(owner)
      expect(await (await handleCloud(new Request(origin + '/api/cloud/session'), { ...f.env, OWNER_DISCORD_ID: undefined }, f.deps)).json()).toEqual({ available: false })
    } finally { f.close() }
  })
})
describe('unique player names and server-owned rename cooldown', () => {
  it('allows the first change immediately, enforces 24 hours including the owner, and accepts the exact boundary', async () => {
    const f = await fixture()
    try {
      const first = await f.rename(a, '  Pie Collector  '); expect(first.status).toBe(200)
      const value = await first.json() as CloudReceipt
      expect(value.account).toMatchObject({ displayName: 'Pie Collector', playerId: 2, nextNameChangeAt: f.now() + NAME_CHANGE_MS })
      expect((await f.rename(a, 'Different')).status).toBe(429)
      expect((await f.rename(owner, 'Owner Alias')).status).toBe(200)
      expect((await f.rename(owner, 'Another Alias')).status).toBe(429)
      f.advance(NAME_CHANGE_MS - 1); expect((await f.rename(a, 'Different')).status).toBe(429)
      f.advance(1); expect((await f.rename(a, 'Different')).status).toBe(200)
      const stored = await readProfile(f.env, a)
      expect(stored.player_name).toBe('Different'); expect(stored.next_allowed_at).toBe(0); expect(stored.payload).toBeNull()
    } finally { f.close() }
  })
  it('treats case/compatibility Unicode equivalents as duplicates without consuming the rejected change', async () => {
    const f = await fixture()
    try {
      expect((await f.rename(a, 'Ｐｉｅ')).status).toBe(200)
      expect((await f.rename(b, 'pie')).status).toBe(409)
      expect((await readProfile(f.env, b)).name_changed_at).toBeNull()
      expect((await f.rename(b, 'Cake')).status).toBe(200)
      expect((await readProfile(f.env, a)).player_name).toBe('Pie')
      f.advance(NAME_CHANGE_MS)
      expect((await f.rename(a, 'Éclair')).status).toBe(200)
      expect((await f.rename(c, 'e\u0301CLAIR')).status).toBe(409)
    } finally { f.close() }
  })
  it('atomically resolves competing claims and competing same-account changes', async () => {
    const f = await fixture()
    try {
      await Promise.all([readProfile(f.env, a), readProfile(f.env, b)])
      const claim = await Promise.all([f.rename(a, 'Same Alias'), f.rename(b, 'same alias')])
      expect(claim.map(r => r.status).sort()).toEqual([200, 409])
      expect(f.sqlite.prepare("SELECT COUNT(*) AS n FROM player_profiles WHERE name_key='same alias'").get()!.n).toBe(1)
      const loser = claim[0].status === 200 ? b : a
      expect((await readProfile(f.env, loser)).name_changed_at).toBeNull()
      const changes = await Promise.all([f.rename(loser, 'First'), f.rename(loser, 'Second')])
      expect(changes.map(r => r.status).sort()).toEqual([200, 429])
    } finally { f.close() }
  })
  it('reserves future Player N defaults and treats an identical retry as a no-op', async () => {
    const f = await fixture()
    try {
      expect((await f.rename(a, 'Player 999')).status).toBe(409)
      expect((await f.rename(a, 'Player 1')).status).toBe(409)
      expect((await f.rename(a, 'Player 2')).status).toBe(200)
      expect((await readProfile(f.env, a)).name_changed_at).toBeNull()
      await f.rename(a, 'Alias'); const at = (await readProfile(f.env, a)).name_changed_at
      f.advance(100); expect((await f.rename(a, ' Alias ')).status).toBe(200)
      expect((await readProfile(f.env, a)).name_changed_at).toBe(at)
      expect((await f.rename(a, 'ALIAS')).status).toBe(429)
    } finally { f.close() }
  })
  it('rejects invalid names, unauthorized changes and forged metadata', async () => {
    const f = await fixture()
    try {
      for (const value of ['', '  ', 'x'.repeat(25), 'one\ntwo', '\u202eevil']) expect((await f.rename(a, value)).status).toBe(422)
      expect((await f.rename(a, '😀'.repeat(24))).status).toBe(200)
      expect((await f.call(a, 'profile', { accountId: b, name: 'Fake' })).status).toBe(409)
      expect((await f.call(b, 'profile', { accountId: b, name: 'Fake', playerId: 1 })).status).toBe(400)
      expect((await f.call(b, 'profile', { accountId: b, name: 'Fake' }, '')).status).toBe(401)
    } finally { f.close() }
  })
  it('rolls back failed changes without burning the day or altering cloud progress', async () => {
    const f = await fixture(), log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const before = await readProfile(f.env, a)
      f.sqlite.exec("CREATE TRIGGER name_failure BEFORE UPDATE OF name ON player_profiles BEGIN SELECT RAISE(ABORT, 'Fixture storage failure'); END")
      const result = await f.rename(a, 'Alias'); expect(result.status).toBe(503)
      expect(await result.text()).not.toContain('Fixture storage failure')
      expect(await readProfile(f.env, a)).toEqual(before); expect(log).toHaveBeenCalled()
    } finally { f.close() }
  })
})
describe('verified Discord avatar persistence', () => {
  it('handles custom/animated hashes and both Discord default-avatar algorithms', () => {
    expect(discordAvatar(a, 'a_' + 'f'.repeat(32))).toBe('https://cdn.discordapp.com/avatars/' + a + '/a_' + 'f'.repeat(32) + '.png?size=128')
    expect(discordAvatar(a, null, '0')).toBe('https://cdn.discordapp.com/embed/avatars/0.png')
    expect(discordAvatar(a, null, '1234')).toBe('https://cdn.discordapp.com/embed/avatars/4.png')
    expect(() => discordAvatar(a, 'https://untrusted.test/image')).toThrow(/invalid avatar/)
  })
  it('updates the verified avatar on login without resetting the chosen name, number or cooldown', async () => {
    const f = await fixture()
    try {
      await f.rename(a, 'Chosen Name'); const original = await readProfile(f.env, a)
      const state = 'f'.repeat(64), provider = vi.fn<typeof fetch>()
      f.deps.fetch = provider
      for (const avatar of ['f'.repeat(32), null]) {
        provider.mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'fixture-only', token_type: 'Bearer' }))).mockResolvedValueOnce(new Response(JSON.stringify({ id: a, username: 'Changed Discord Name', avatar, discriminator: '0' })))
        const result = await f.call(a, 'callback?state=' + state + '&code=fixture', undefined, '__Host-spinner_oauth=' + state)
        expect(result.status).toBe(303)
        const profile = await readProfile(f.env, a)
        expect(profile).toMatchObject({ player_id: original.player_id, player_name: 'Chosen Name', name_changed_at: original.name_changed_at })
        expect(profile.avatar_url).toBe(discordAvatar(a, avatar))
      }
      expect(f.sqlite.prepare("SELECT seq FROM sqlite_sequence WHERE name='player_profiles'").get()!.seq).toBe(2)
    } finally { f.close() }
  })
  it('adds metadata to old cloud accounts without changing any saved bytes or cooldowns', () => {
    const db = new DatabaseSync(':memory:')
    try {
      db.exec(readFileSync(new URL('../migrations/0001_cloud_saves.sql', import.meta.url), 'utf8'))
      db.prepare('INSERT INTO cloud_profiles(discord_id,display_name,payload,backup_payload,cloud_revision,next_allowed_at) VALUES(?,?,?,?,?,?)').run(a, 'Old Discord Name', '{"original":"snapshot"}', '{"original":"backup"}', 7, 123456)
      const before = db.prepare('SELECT * FROM cloud_profiles').get()
      db.exec(readFileSync(new URL('../migrations/0002_player_profiles.sql', import.meta.url), 'utf8'))
      expect(db.prepare('SELECT * FROM cloud_profiles').get()).toEqual(before)
      expect(db.prepare('SELECT player_id,discord_id,name FROM player_profiles').get()).toMatchObject({ player_id: 1, discord_id: null, name: 'Player 1' })
    } finally { db.close() }
  })
})
