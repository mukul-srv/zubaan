import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { POST } from '../../../api/tts'

describe('hosted voice address', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubEnv('VITE_PUBLIC_URL', '')
    vi.stubEnv('VITE_E2E', '')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it.each(['https://zubaan.mukulsrv.dev', 'https://zubaan-lovat.vercel.app'])('%s/app asks the function at the site root', async (origin) => {
    const fetchMock = vi.fn(async () => Response.json({ ok: true, languages: ['hi-IN'] }))
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('location', { protocol: 'https:', hostname: new URL(origin).hostname, origin, pathname: '/app' })
    const { cloudVoiceSupports } = await import('./cloudVoice')
    expect(await cloudVoiceSupports('hi-IN')).toBe(true)
    expect(fetchMock).toHaveBeenCalledWith(`${origin}/api/tts`, expect.anything())
  })

  it.each([
    ['https://zubaan.mukulsrv.dev', 400],
    ['https://zubaan.mukulsrv.dev.evil.example', 403],
  ])('POST from %s with no text answers %i', async (origin, status) => {
    const response = await POST(new Request('https://zubaan.mukulsrv.dev/api/tts', { method: 'POST', headers: { origin }, body: '{}' }))
    expect(response.status).toBe(status)
  })
})
