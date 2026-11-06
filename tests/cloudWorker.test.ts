import { describe, expect, it, vi } from 'vitest'
import worker from '../server/worker'
describe('native Worker API routing before SPA assets', () => {
  it('returns JSON for the cloud API instead of serving the SPA, while other requests reach assets', async () => {
    const assets = vi.fn().mockResolvedValue(new Response('<html>game</html>'))
    const env = { ASSETS: { fetch: assets } }
    const response = await worker.fetch(new Request('https://game.test/api/cloud/session'), env)
    expect(response.headers.get('Content-Type')).toContain('application/json')
    expect(await response.json()).toEqual({ available: false }); expect(assets).not.toHaveBeenCalled()
    expect((await worker.fetch(new Request('https://game.test/api/cloud/unknown'), env)).status).toBe(404)
    expect((await worker.fetch(new Request('https://game.test/'), env)).status).toBe(200)
    expect(assets).toHaveBeenCalledOnce()
  })
})
