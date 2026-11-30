import { describe, expect, it } from 'vitest'
import { fingerprintPayload, sealPact, sha256Hex } from '../certificate/seal'
import type { SealedPact } from '../../types/pact'
import { checkReceipt, decodeReceipt, encodeReceipt } from './code'
import { createKeyPair, signFingerprint, verifySignature } from './signing'

const b64url = (s: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

async function signedPact(): Promise<SealedPact> {
  const pact = await sealPact({
    contract: { worker_name: 'Murugan', employer_name: 'Patil', trade: 'Construction', rate_amount: 700, rate_unit: 'per_day', duration: '30 din', perks: ['Khana'], settlement_day: 'Har Shanivar', raw_transcript: '700 roz pakka' },
    consent: { worker: { method: 'voice', at: '2026-11-30T10:00:00.000Z' }, employer: { method: 'voice', at: '2026-11-30T10:00:05.000Z' } },
    language: 'hinglish',
    source: 'mic',
    parserEngine: 'heuristic',
    recordingId: null,
    audioDigest: null,
    peaks: [],
    insights: { summary: null, conditions: [], unclear: [] },
    now: new Date('2026-11-30T10:01:00.000Z'),
    exists: () => false,
  })
  pact.signature = await signFingerprint(await createKeyPair(), pact.fingerprint)
  return pact
}

/** What the trust judge did: edit the wage, recompute the unkeyed hash, re-encode. */
async function forge(code: string, resign?: CryptoKeyPair): Promise<string> {
  const payload = await decodeReceipt(code)
  payload.contract = { ...payload.contract, rate_amount: 400 }
  payload.fingerprint = await sha256Hex(fingerprintPayload(payload))
  if (resign) payload.signature = await signFingerprint(resign, payload.fingerprint)
  return `ZB0.${b64url(JSON.stringify(payload))}`
}

describe('receipt signatures', () => {
  it('verifies a genuine signed receipt and names the signing phone', async () => {
    const pact = await signedPact()
    expect(await verifySignature(pact.fingerprint, pact.signature!)).toBe(true)
    const check = await checkReceipt(await encodeReceipt(pact), [])
    expect(check).toMatchObject({ status: 'intact', signed: 'valid', keyId: pact.signature!.keyId })
  })

  it('catches the ₹700 → ₹400 forgery that the unkeyed hash let through', async () => {
    const pact = await signedPact()
    const check = await checkReceipt(await forge(await encodeReceipt(pact)), [])
    expect(check.status).toBe('altered')
  })

  it('a forger who re-signs with their own key shows up as a different phone', async () => {
    const pact = await signedPact()
    const check = await checkReceipt(await forge(await encodeReceipt(pact), await createKeyPair()), [])
    if (check.status === 'invalid') throw new Error('invalid')
    expect(check.signed).toBe('valid')
    expect(check.keyId).not.toBe(pact.signature!.keyId)
  })

  it('two different receipts with one id signed by the same phone are flagged as a same-signer conflict', async () => {
    const keys = await createKeyPair()
    const original = await signedPact()
    original.signature = await signFingerprint(keys, original.fingerprint)
    const check = await checkReceipt(await forge(await encodeReceipt(original), keys), [original])
    if (check.status === 'invalid') throw new Error('invalid')
    expect(check).toMatchObject({ local: 'different', sameSignerConflict: true })
  })

  it('rejects a signature whose key id was swapped', async () => {
    const pact = await signedPact()
    expect(await verifySignature(pact.fingerprint, { ...pact.signature!, keyId: 'AAAA-BBBB' })).toBe(false)
  })

  it('malformed receipt payloads are invalid, never a crash', async () => {
    const pact = await signedPact()
    const payload = await decodeReceipt(await encodeReceipt(pact))
    const broken = { ...payload, contract: { trade: 'x', rate_amount: 1 } }
    expect((await checkReceipt(`ZB0.${b64url(JSON.stringify(broken))}`, [])).status).toBe('invalid')
  })
})
