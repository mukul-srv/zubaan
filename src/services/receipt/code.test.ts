import { describe, expect, it, vi } from 'vitest'
import type { SealedPact } from '../../types/pact'
import { sealPact } from '../certificate/seal'
import { checkReceipt, decodeReceipt, encodeReceipt, receiptLink, receiptQrDataUrl, shortCode } from './code'

const yes = (at: string, name: string) => ({
  method: 'voice' as const,
  at,
  voice: { clipId: 'c1', clipDigest: 'ab'.repeat(32), heard: `haan ${name}`, match: 'match' as const, score: 0.83, otherScore: 0.12 },
})
const enrol = (name: string) => ({ name, heard: `main ${name}`, at: '2026-11-30T10:00:00.000Z', clipId: 'e1', clipDigest: 'cd'.repeat(32) })

async function makePact(): Promise<SealedPact> {
  return sealPact({
    contract: {
      worker_name: 'रामू',
      employer_name: 'முருகன்',
      trade: 'mistri',
      rate_amount: 800,
      rate_unit: 'per_day',
      duration: '10 din',
      perks: ['khana', 'chai'],
      settlement_day: 'Saturday',
      raw_transcript: 'Ramu bhai, kal se 10 din kaam hai, 800 rupaye roz, khana milega, Saturday ko hisaab.',
    },
    consent: { worker: yes('2026-11-30T10:05:00.000Z', 'रामू'), employer: yes('2026-11-30T10:05:10.000Z', 'முருகன்') },
    language: 'hinglish',
    source: 'mic',
    parserEngine: 'heuristic',
    recordingId: 'r1',
    audioDigest: 'ef'.repeat(32),
    peaks: [1, 2, 3],
    insights: { summary: 'Daily wage mason job', conditions: ['food provided'], unclear: [] },
    recordingConsent: { worker: enrol('रामू'), employer: enrol('முருகன்'), keepAudio: true, voicesDistinct: true },
    replaces: null,
    now: new Date('2026-11-30T10:06:00.000Z'),
    exists: () => false,
  })
}

const b64url = (s: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

describe('receipt code', () => {
  it('round-trips a realistic pact and reports length', async () => {
    const pact = await makePact()
    const code = await encodeReceipt(pact)
    console.log('typical receipt code length:', code.length)
    expect(code).toMatch(/^ZB1\.[A-Za-z0-9_-]+$/)
    const payload = await decodeReceipt(code)
    expect(payload.contract.worker_name).toBe('रामू')
    expect(payload.contract.employer_name).toBe('முருகன்')
    expect(payload.fingerprint).toBe(pact.fingerprint)
    expect((await checkReceipt(code, [])).status).toBe('intact')
  })

  it('flags altered terms', async () => {
    const pact = await makePact()
    const payload = JSON.parse(JSON.stringify(await decodeReceipt(await encodeReceipt(pact))))
    payload.contract.rate_amount = 400
    const check = await checkReceipt('ZB0.' + b64url(JSON.stringify(payload)), [pact])
    expect(check.status).toBe('altered')
    if (check.status !== 'invalid') expect(check.local).toBe('same')
  })

  it('rejects garbage', async () => {
    for (const bad of ['', 'hello', 'ZB1.', 'ZB1.!!!', 'ZB1.AAAA', 'ZB0.' + b64url('{"a":1}'), 'ZB0.' + b64url('nope')]) {
      expect((await checkReceipt(bad, [])).status).toBe('invalid')
    }
    await expect(decodeReceipt('xyz')).rejects.toMatchObject({ name: 'ReceiptCodeError' })
  })

  it('finds the code inside a share text', async () => {
    const code = await encodeReceipt(await makePact())
    const text = `Zubaan receipt\nRamu - 800/day\n\n  ${code}  \nVerify in Zubaan.`
    expect((await checkReceipt(text, [])).status).toBe('intact')
  })

  it('compares with local pacts', async () => {
    const pact = await makePact()
    const code = await encodeReceipt(pact)
    const same = await checkReceipt(code, [pact])
    const diff = await checkReceipt(code, [{ ...pact, fingerprint: '0'.repeat(64) }])
    const none = await checkReceipt(code, [{ ...pact, id: 'ZBN-2026-0000' }])
    expect([same, diff, none].map((c) => (c.status === 'invalid' ? c.status : c.local))).toEqual(['same', 'different', 'not-found'])
  })

  it('formats short code', () => {
    expect(shortCode('ab12cd34ef567890')).toBe('AB12-CD34-EF56')
  })

  it('makes a PNG QR, with fallback for oversized codes', async () => {
    const code = await encodeReceipt(await makePact())
    expect(await receiptQrDataUrl(code)).toMatch(/^data:image\/png;base64,/)
    const big = await makePact()
    big.contract.raw_transcript = Array.from({ length: 4000 }, (_, i) => `w${i * 7919}`).join(' ')
    const bigCode = await encodeReceipt(big)
    expect(bigCode.length).toBeGreaterThan(2400)
    expect(await receiptQrDataUrl(bigCode)).toMatch(/^data:image\/png;base64,/)
  })

  it('gives no tap-to-verify link when the app has no public address', () => {
    // CI builds set VITE_PUBLIC_URL for the hosted copy; this case is a self-hosted build without one.
    vi.stubEnv('VITE_PUBLIC_URL', '')
    try {
      expect(receiptLink('ZB1.abc')).toBeNull()
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('links to the configured public address', () => {
    vi.stubEnv('VITE_PUBLIC_URL', 'https://example.org/app/')
    try {
      expect(receiptLink('ZB1.abc')).toMatch(/^https:\/\/example\.org\/app\/#verify=ZB1\.abc/)
    } finally {
      vi.unstubAllEnvs()
    }
  })
})
