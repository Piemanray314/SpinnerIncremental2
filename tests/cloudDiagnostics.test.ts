import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { cloudDatabase } from './fixtures/cloudDatabase'
import { cloudFailureCategory } from '../server/cloud/diagnostics'
import { handleCloud } from '../server/cloud/handler'
import type { CloudEnv } from '../server/cloud/types'

describe('safe cloud failure diagnostics', () => {
  it('classifies nested D1 and runtime failures without returning technical text', () => {
    expect(cloudFailureCategory(new Error('D1_ERROR', { cause: new Error('no such table: cloud_sessions') }))).toBe('d1_schema')
    expect(cloudFailureCategory(new Error('D1_TYPE_ERROR: unsupported value'))).toBe('d1_binding')
    expect(cloudFailureCategory(new Error('UNIQUE constraint failed: player_profiles.name_key'))).toBe('d1_constraint')
    expect(cloudFailureCategory(new Error('D1_ERROR: temporarily unavailable'))).toBe('d1_storage')
    expect(cloudFailureCategory(new TypeError('fetch failed'))).toBe('network')
    expect(cloudFailureCategory(new TypeError('Illegal invocation'))).toBe('runtime_invocation')
    expect(cloudFailureCategory({ message: 'not a trusted error' })).toBe('internal')
  })
  it('correlates failures by reference and action without logging callback codes, SQL or credentials', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const env: CloudEnv = { CLOUD_ORIGIN: 'https://stage.example.test', DISCORD_CLIENT_ID: '123456789012345678', DISCORD_CLIENT_SECRET: 'private-secret', OWNER_DISCORD_ID: '223456789012345678', SPINNER_DB: { prepare() { throw new Error('D1_ERROR: no such table: private_table; private-secret private-token') }, async batch() {} } }
      const response = await handleCloud(new Request(env.CLOUD_ORIGIN + '/api/cloud/session?code=private-code', { headers: { Cookie: '__Host-spinner_session=' + 'a'.repeat(64) } }), env)
      const body = await response.json() as { error: { code: string; reference: string } }
      expect(response.status).toBe(503)
      expect(body.error.code).toBe('storage')
      expect(body.error.reference).toMatch(/^[a-f0-9-]{36}$/)
      expect(log).toHaveBeenCalledWith('Spinner cloud request failed', { reference: body.error.reference, action: 'session', category: 'd1_schema' })
      expect(JSON.stringify([body, log.mock.calls])).not.toMatch(/private-|private_table/)
      log.mockClear()
      expect((await handleCloud(new Request(env.CLOUD_ORIGIN + '/api/cloud/save', { method: 'POST' }), env)).status).toBe(403)
      expect(log).not.toHaveBeenCalled()
    } finally { log.mockRestore() }
  })
})

describe('staging deployment isolation', () => {
  it('keeps Worker names and D1 bindings distinct with explicit staging commands', () => {
    const stage = JSON.parse(readFileSync(new URL('../wrangler.staging.jsonc', import.meta.url), 'utf8'))
    const production = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8')
    const scripts = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).scripts
    expect(stage.name).toBe('spinnerincremental2-staging')
    expect(stage.d1_databases).toEqual([{ binding: 'SPINNER_DB', database_name: 'spinnerincremental-staging', database_id: '2fbb402e-c1ee-49df-ae91-42ef0ec1c171', migrations_dir: 'migrations' }])
    expect(stage.vars.CLOUD_ORIGIN).toBe('https://spinnerincremental2-staging.piemanray.workers.dev')
    expect(stage.keep_vars).toBe(true)
    expect(JSON.stringify(stage)).not.toMatch(/612480c5-d1d0-4325-8ada-29385c0515d7|DISCORD_CLIENT_SECRET/)
    expect(production).not.toContain('2fbb402e-c1ee-49df-ae91-42ef0ec1c171')
    expect(scripts['cloud:deploy:staging']).toContain('--config wrangler.staging.jsonc')
    expect(scripts['cloud:db:staging']).toContain('spinnerincremental-staging --remote --config wrangler.staging.jsonc')
  })
})

describe('native Worker provider fetch receiver', () => {
  it('calls the default fetch with its global receiver rather than the dependencies object', async () => {
    const sql = cloudDatabase(), state = 'f'.repeat(64)
    const provider = vi.spyOn(globalThis, 'fetch').mockImplementation(function (this: unknown, input) {
      expect(this).toBe(globalThis)
      return Promise.resolve(Response.json(String(input).endsWith('/oauth2/token') ? { access_token: 'ephemeral-fixture', token_type: 'Bearer' } : { id: '123456789012345678', username: 'Fixture', avatar: null }))
    })
    try {
      const env: CloudEnv = { CLOUD_ORIGIN: 'https://stage.example.test', DISCORD_CLIENT_ID: '323456789012345678', DISCORD_CLIENT_SECRET: 'fixture-only', OWNER_DISCORD_ID: '223456789012345678', SPINNER_DB: sql.db }
      const response = await handleCloud(new Request(env.CLOUD_ORIGIN + '/api/cloud/callback?state=' + state + '&code=fixture', { headers: { Cookie: '__Host-spinner_oauth=' + state } }), env)
      expect(response.status).toBe(303)
      expect(provider).toHaveBeenCalledTimes(2)
      expect(sql.sqlite.prepare('SELECT discord_id FROM player_profiles WHERE player_id=2').get()?.discord_id).toBe('123456789012345678')
    } finally { provider.mockRestore(); sql.close() }
  })
})

it('emits operational metrics only when opted in and never logs raw routes or account/request data',async()=>{
 const log=vi.spyOn(console,'info').mockImplementation(()=>{});try{
  const request=new Request('https://stage.example.test/api/cloud/not-a-route-private?token=private',{headers:{Cookie:'private'}})
  await handleCloud(request,{});expect(log).not.toHaveBeenCalled()
  await handleCloud(request,{CLOUD_METRICS:'1'});expect(log).toHaveBeenCalledWith('Spinner cloud metric',{action:'unknown',status:404,elapsedMs:expect.any(Number)})
  expect(JSON.stringify(log.mock.calls)).not.toContain('private')
 }finally{log.mockRestore()}
})
