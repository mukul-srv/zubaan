import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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
})
