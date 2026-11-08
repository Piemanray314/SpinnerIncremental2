import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ProfileView, AccountSettings } from '../src/ui/AccountSettings'
import { CloudAccountContext } from '../src/ui/cloudAccountContext'
import { normalizePlayerName, validPlayerName } from '../src/services/playerProfile'
import { mergeCloudAccount } from '../src/services/mergeCloudAccount'
import { changePlayerName } from '../src/services/cloudApi'
import { Settings } from '../src/ui/Settings'
import { freshState } from '../src/game/engine'
import type { CloudInfo } from '../src/services/cloudTypes'
vi.mock('../src/runtime/browser',()=>({game:{getSnapshot:vi.fn()},startBrowserRuntime:vi.fn(),stopBrowserRuntime:vi.fn()}))
const account: CloudInfo = { accountId: '123456789012345678', playerId: 2, displayName: 'Player 2', avatarUrl: 'https://cdn.discordapp.com/embed/avatars/0.png', nextNameChangeAt: 0, hasSave: false, revision: 0, savedAt: null, nextAllowedAt: 0, ownerExempt: false }
afterEach(() => vi.unstubAllGlobals())
describe('Settings profile presentation', () => {
  it('shows the saved avatar, player number and exact available hint', () => {
    const html = renderToStaticMarkup(<ProfileView account={account} now={10000} busy={false} draft="" setDraft={() => {}} changeName={() => {}} />)
    expect(html).toContain('Player ID: 2'); expect(html).toContain('Your Discord profile picture')
    expect(html).toContain('placeholder="Name change available"')
    expect(html).not.toContain('maxLength="24"') // UTF-16 input limits must not truncate 24 emoji.
  })
  it('shows the exact cooldown hint and disables the field until the deadline', () => {
    const html = renderToStaticMarkup(<ProfileView account={{ ...account, nextNameChangeAt: 10001 }} now={10000} busy={false} draft="" setDraft={() => {}} changeName={() => {}} />)
    expect(html).toContain('placeholder="Wait a day before name changing again"')
    expect(html).toMatch(/<input[^>]*disabled=""/)
  })
  it('places Discord sign-in in the Settings account section and escapes displayed names', () => {
    vi.stubGlobal('location', { search: '' })
    const value = { session: { available: true as const, account: null }, refresh: async () => {}, updateAccount: () => {}, clearAccount: () => {}, signOut: async () => {} }
    expect(renderToStaticMarkup(<CloudAccountContext.Provider value={value}><AccountSettings /></CloudAccountContext.Provider>)).toContain('href="/api/cloud/login"')
    const html = renderToStaticMarkup(<ProfileView account={{ ...account, displayName: '<img src=x onerror=x>' }} now={0} busy={false} draft="" setDraft={() => {}} changeName={() => {}} />)
    expect(html).toContain('&lt;img src=x onerror=x&gt;'); expect(html).not.toContain('<img src=x')
  })
  it('keeps account actions with the profile before the form and renders the renamed settings sections', () => {
    vi.stubGlobal('location', { search: '' })
    const value = { session: { available: true as const, account }, refresh: async () => {}, updateAccount: () => {}, clearAccount: () => {}, signOut: async () => {} }
    const html = renderToStaticMarkup(<CloudAccountContext.Provider value={value}><Settings state={freshState()} disabled={false} action={() => {}} /></CloudAccountContext.Provider>)
    expect(html).toContain('aria-label="Account Settings"')
    expect(html).toContain('aria-label="General Settings"')
    expect(html).toMatch(/class="account-overview">.*aria-label="Account Actions">.*Refresh Account.*Sign Out.*<form class="player-name-form"/)
    expect(html).toContain('Local Progress')
    expect(html).not.toContain('<h2>Presentation</h2>')
  })
  it('uses normalized Unicode code points instead of economic formatting or UTF-16 length', () => {
    expect(normalizePlayerName('  Ｐｉｅ  ')).toBe('Pie')
    expect(validPlayerName('😀'.repeat(24))).toBe(true); expect(validPlayerName('😀'.repeat(25))).toBe(false)
    expect(validPlayerName('bad\nname')).toBe(false)
  })
  it('does not let a late cloud receipt undo a newer name or cooldown', () => {
    const renamed = { ...account, displayName: 'New Name', nextNameChangeAt: 100000 }
    const saved = { ...account, revision: 1, hasSave: true, nextAllowedAt: 20000 }
    expect(mergeCloudAccount(renamed, saved)).toMatchObject({ displayName: 'New Name', nextNameChangeAt: 100000, revision: 1, nextAllowedAt: 20000 })
    expect(mergeCloudAccount(saved, renamed)).toMatchObject({ displayName: 'New Name', revision: 1, nextAllowedAt: 20000 })
    expect(mergeCloudAccount(account, { ...saved, playerId: 1 })).toEqual(account)
  })
  it('sends name changes as authenticated profile actions without including gameplay saves or IDs to assign', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ account }), { headers: { 'Content-Type': 'application/json' } }))
    vi.stubGlobal('fetch', fetch)
    await changePlayerName(account.accountId, 'Alias', new AbortController().signal)
    expect(fetch.mock.calls[0][0]).toBe('/api/cloud/profile')
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ accountId: account.accountId, name: 'Alias' })
    expect(fetch.mock.calls[0][1].credentials).toBe('same-origin')
  })
})
