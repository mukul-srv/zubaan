import { expect, it } from 'vitest'
import { POST } from '../api/tts'

// Outside src/ because the Docker build type-checks src/ without the api/ folder.
it.each([
  ['https://zubaan.mukulsrv.dev', 400],
  ['https://zubaan.mukulsrv.dev.evil.example', 403],
])('voice service: POST from %s with no text answers %i', async (origin, status) => {
  const response = await POST(new Request('https://zubaan.mukulsrv.dev/api/tts', { method: 'POST', headers: { origin }, body: '{}' }))
  expect(response.status).toBe(status)
})
