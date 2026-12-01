import { describe, expect, it } from 'vitest'
import type { LedgerEntry, SealedPact } from '../../types/pact'
import { sealPact, sha256Hex } from '../certificate/seal'
import { buildCustodyEntry, verifyCustody, type CustodyEntry } from '../custody/custody'
import { buildEntry } from '../ledger/chain'
import { createKeyPair } from '../receipt/signing'
import { buildEvidencePack } from './bundle'
import { buildZip, crc32, readZip } from './zip'

const enc = new TextEncoder()
const dec = new TextDecoder()

async function sealed(audioDigest: string | null = null): Promise<SealedPact> {
  return sealPact({
    contract: { worker_name: 'Ramesh', employer_name: 'Sharma', trade: 'Painting', rate_amount: 800, rate_unit: 'per_day', duration: '3 din', perks: [], settlement_day: 'Shanivar', raw_transcript: 'x' },
    consent: { worker: { method: 'voice', at: '2026-12-01T10:00:00.000Z' }, employer: { method: 'voice', at: '2026-12-01T10:00:05.000Z' } },
    language: 'hinglish',
    source: 'mic',
    parserEngine: 'heuristic',
    recordingId: audioDigest ? 'rec-1' : null,
    audioDigest,
    peaks: [],
    insights: { summary: null, conditions: [], unclear: [] },
    now: new Date('2026-12-01T10:01:00.000Z'),
    exists: () => false,
  })
}

describe('zip', () => {
  it('computes the standard CRC-32', () => {
    expect(crc32(enc.encode('123456789'))).toBe(0xcbf43926)
  })

  it('round-trips stored files with UTF-8 names byte for byte', () => {
    const files = [
      { name: 'a.txt', data: enc.encode('hello') },
      { name: 'audio/हाँ.webm', data: new Uint8Array([0, 1, 2, 255]) },
    ]
    const back = readZip(buildZip(files, new Date('2026-12-01T10:00:00')))
    expect(back.map((f) => f.name)).toEqual(['a.txt', 'audio/हाँ.webm'])
    expect(dec.decode(back[0].data)).toBe('hello')
    expect([...back[1].data]).toEqual([0, 1, 2, 255])
  })
})

describe('custody trail', () => {
  it('chains from the fingerprint, verifies signatures, and catches edits, drops and a clock moved back', async () => {
    const pact = await sealed()
    const keys = await createKeyPair()
    const trail: CustodyEntry[] = []
    trail.push(await buildCustodyEntry(pact, trail, { event: 'sealed' }, keys, new Date('2026-12-01T10:01:00Z')))
    trail.push(await buildCustodyEntry(pact, trail, { event: 'copy-sent', via: 'whatsapp' }, keys, new Date('2026-12-01T10:02:00Z')))
    trail.push(await buildCustodyEntry(pact, trail, { event: 'paper' }, keys, new Date('2026-12-01T09:00:00Z')))
    expect(trail[0].prevHash).toBe(pact.fingerprint)

    const ok = await verifyCustody(pact.fingerprint, trail)
    expect(ok.ok).toBe(true)
    expect(ok.clockBack).toEqual([3])

    const edited = trail.map((e, i) => (i === 1 ? { ...e, via: 'telegram' } : e))
    expect((await verifyCustody(pact.fingerprint, edited)).brokenAt).toBe(2)
    expect((await verifyCustody(pact.fingerprint, [trail[0], trail[2]])).ok).toBe(false)
    expect((await verifyCustody('0'.repeat(64), trail)).brokenAt).toBe(1)
  })
})

describe('evidence pack', () => {
  it('holds the receipt, account, trail and recordings, with checksums that match every file', async () => {
    const audioBytes = enc.encode('fake-audio')
    const pact = await sealed(await sha256Hex(audioBytes.buffer as ArrayBuffer))
    const chain: LedgerEntry[] = []
    chain.push(await buildEntry(pact, chain, { kind: 'work', day: '2026-12-01', units: 1, source: 'tap', confirmedBy: null }, null))
    const custody = [await buildCustodyEntry(pact, [], { event: 'sealed' }, null)]
    const pack = await buildEvidencePack({
      pact,
      chain,
      custody,
      getBlob: async (id) => (id === 'rec-1' ? new Blob([audioBytes], { type: 'audio/webm' }) : null),
      now: new Date('2026-12-02T10:00:00Z'),
    })
    const files = readZip(pack.bytes)
    const names = files.map((f) => f.name)
    expect(names).toEqual(
      expect.arrayContaining(['README.txt', 'receipt.json', 'receipt-code.txt', 'hisaab.json', 'custody.json', 'audio/conversation.webm', 'CHECKS.txt', 'SECTION-63-HASHES.txt', 'SHA256SUMS']),
    )
    expect(pack.audio).toEqual([{ role: 'conversation', status: 'match' }])

    // `sha256sum -c` would pass: every listed hash matches the stored bytes.
    const sums = dec.decode(files.find((f) => f.name === 'SHA256SUMS')!.data).trim().split('\n')
    expect(sums).toHaveLength(files.length - 1)
    for (const line of sums) {
      const [hash, name] = line.split('  ')
      const f = files.find((x) => x.name === name)!
      expect(await sha256Hex(f.data.buffer.slice(f.data.byteOffset, f.data.byteOffset + f.data.byteLength) as ArrayBuffer), name).toBe(hash)
    }
    expect(await sha256Hex(files.find((f) => f.name === 'SHA256SUMS')!.data.buffer as ArrayBuffer)).toBe(pack.sumsDigest)

    const checks = dec.decode(files.find((f) => f.name === 'CHECKS.txt')!.data)
    expect(checks).toContain('terms unchanged since sealing: yes')
    expect(checks).toContain('conversation: match')
    expect(dec.decode(files.find((f) => f.name === 'SECTION-63-HASHES.txt')!.data)).toContain(pact.fingerprint)
  })

  it('reports a recording that no longer matches what was sealed', async () => {
    const pact = await sealed('a'.repeat(64))
    const pack = await buildEvidencePack({ pact, chain: [], custody: [], getBlob: async () => new Blob(['other']) })
    expect(pack.audio[0].status).toBe('mismatch')
  })
})
