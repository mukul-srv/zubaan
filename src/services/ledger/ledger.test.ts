import { describe, expect, it } from 'vitest'
import type { LedgerEntry, SealedPact } from '../../types/pact'
import { buildEntry, chainHead, verifyChain } from './chain'
import { buildDashboard, computeHisaab, nextPaymentDate, plannedUnits } from './derive'
import { parseSpokenEntry } from './spoken'

const pact = (over: Partial<SealedPact['contract']> = {}, id = 'ZBN-2026-0001'): SealedPact =>
  ({
    id,
    fingerprint: 'f'.repeat(64),
    createdAt: '2026-11-30T10:00:00.000Z',
    contract: {
      worker_name: 'Ramesh',
      employer_name: 'Sharma',
      trade: 'Painting',
      rate_amount: 800,
      rate_unit: 'per_day',
      duration: '3 din',
      perks: [],
      settlement_day: 'Shanivar',
      raw_transcript: '',
      ...over,
    },
  }) as SealedPact

type Row = Parameters<typeof buildEntry>[2]
const work = (day: string, units = 1): Row => ({ kind: 'work', day, units, source: 'tap', confirmedBy: null })
const pay = (day: string, amount: number, paymentKind: 'advance' | 'wage' = 'wage'): Row => ({ kind: 'payment', day, amount, paymentKind, source: 'tap', confirmedBy: null })

async function chainOf(p: SealedPact, rows: Row[], keys: CryptoKeyPair | null = null): Promise<LedgerEntry[]> {
  const chain: LedgerEntry[] = []
  for (const row of rows) chain.push(await buildEntry(p, chain, row, keys, new Date('2026-12-01T09:00:00Z')))
  return chain
}

describe('hisaab chain', () => {
  it('links the first row to the agreement fingerprint and verifies a clean chain', async () => {
    const p = pact()
    const chain = await chainOf(p, [work('2026-12-01'), pay('2026-12-01', 500, 'advance')])
    expect(chain[0].prevHash).toBe(p.fingerprint)
    expect(chain[1].prevHash).toBe(chain[0].hash)
    expect(chainHead(p.fingerprint, chain)).toBe(chain[1].hash)
    expect(await verifyChain(p.fingerprint, chain)).toMatchObject({ ok: true, verified: 2 })
  })

  it('catches an edited amount, a dropped row, a wrong start and a forged void', async () => {
    const p = pact()
    const chain = await chainOf(p, [work('2026-12-01'), pay('2026-12-01', 500), work('2026-12-02')])
    const edited = chain.map((r) => (r.seq === 2 ? { ...r, amount: 50 } : r))
    expect(await verifyChain(p.fingerprint, edited)).toMatchObject({ ok: false, verified: 1, problem: { seq: 2, kind: 'hash' } })
    expect((await verifyChain(p.fingerprint, [chain[0], chain[2]])).problem?.kind).toBe('order')
    expect((await verifyChain('0'.repeat(64), chain)).problem).toEqual({ seq: 1, kind: 'link' })
    const forged = await chainOf(p, [{ kind: 'void', day: '2026-12-01', voids: 'nope', source: 'tap', confirmedBy: null }])
    expect((await verifyChain(p.fingerprint, forged)).problem?.kind).toBe('void-target')
  })

  it('signs rows and rejects a row whose signature was tampered with', async () => {
    const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify'])
    const p = pact()
    const chain = await chainOf(p, [work('2026-12-01')], keys)
    const ok = await verifyChain(p.fingerprint, chain)
    expect(ok.ok).toBe(true)
    expect(ok.signers).toHaveLength(1)
    const sig = chain[0].signature!
    const flipped = sig.value.startsWith('A') ? `B${sig.value.slice(1)}` : `A${sig.value.slice(1)}`
    const forged = { ...chain[0], signature: { ...sig, value: flipped } }
    expect((await verifyChain(p.fingerprint, [forged])).problem?.kind).toBe('signature')
  })
})

describe('computeHisaab', () => {
  it('per day: earned from days, advances reduce what is owed, voided rows stop counting', async () => {
    const p = pact()
    const chain = await chainOf(p, [pay('2026-11-30', 500, 'advance'), work('2026-12-01'), work('2026-12-02'), work('2026-12-02')])
    chain.push(await buildEntry(p, chain, { kind: 'void', day: '2026-12-02', voids: chain[3].id, source: 'tap', confirmedBy: null }, null))
    const h = computeHisaab(p, chain)
    expect(h).toMatchObject({ units: 2, plannedUnits: 3, earned: 1600, paid: 500, advances: 500, balance: 1100, status: 'owed' })
    expect(h.voided.has(chain[3].id)).toBe(true)
    expect(h.live).toHaveLength(3)
  })

  it('fixed job counts once, and paying ahead shows as ahead', async () => {
    const p = pact({ rate_unit: 'fixed_job', rate_amount: 5000, duration: '1 hafta' })
    const chain = await chainOf(p, [pay('2026-12-01', 2000, 'advance')])
    expect(computeHisaab(p, chain)).toMatchObject({ earned: 0, balance: -2000, status: 'ahead' })
    chain.push(await buildEntry(p, chain, work('2026-12-05'), null))
    chain.push(await buildEntry(p, chain, work('2026-12-05'), null))
    expect(computeHisaab(p, chain)).toMatchObject({ units: 1, earned: 5000, balance: 3000 })
  })

  it('reads planned length in the agreement unit', () => {
    expect(plannedUnits('3 din', 'per_day')).toBe(3)
    expect(plannedUnits('2 hafte', 'per_day')).toBe(14)
    expect(plannedUnits('5 दिन', 'per_day')).toBe(5)
    expect(plannedUnits('3 days', 'per_day')).toBe(3)
    expect(plannedUnits('6 mahine', 'per_month')).toBe(6)
    expect(plannedUnits('Ongoing (month-to-month)', 'per_month')).toBeNull()
  })
})

describe('nextPaymentDate', () => {
  const monday = new Date(2026, 10, 30) // Mon 30 Nov 2026
  it('weekday, in any script', () => {
    expect(nextPaymentDate('Shanivar', monday)?.getDate()).toBe(5)
    expect(nextPaymentDate('हर शनिवार', monday)?.getDate()).toBe(5)
    expect(nextPaymentDate('Monday', monday)?.getDate()).toBe(30)
  })
  it('date of the month and daily', () => {
    expect(nextPaymentDate('Har mahine ki 5 tareekh', monday)?.toDateString()).toBe(new Date(2026, 11, 5).toDateString())
    expect(nextPaymentDate('Roz shaam (rozana)', monday)?.getDate()).toBe(30)
    expect(nextPaymentDate('Kaam khatam hone par', monday)).toBeNull()
    expect(nextPaymentDate(null, monday)).toBeNull()
  })
})

describe('parseSpokenEntry', () => {
  const today = new Date(2026, 11, 2) // Wed 2 Dec 2026
  it('work days', () => {
    expect(parseSpokenEntry('aaj kaam kiya', 'per_day', today)).toEqual([{ kind: 'work', day: '2026-12-02', units: 1 }])
    expect(parseSpokenEntry('kal aur parso do din kaam hua', 'per_day', today)[0]).toMatchObject({ kind: 'work', units: 2 })
    expect(parseSpokenEntry('aaj aadha din kaam hua', 'per_day', today)).toEqual([{ kind: 'work', day: '2026-12-02', units: 0.5 }])
    expect(parseSpokenEntry('आज काम किया', 'per_day', today)).toEqual([{ kind: 'work', day: '2026-12-02', units: 1 }])
    expect(parseSpokenEntry('worked today', 'per_day', today)).toEqual([{ kind: 'work', day: '2026-12-02', units: 1 }])
    expect(parseSpokenEntry('aaj kaam nahi hua', 'per_day', today)).toEqual([])
  })
  it('payments, advances and both at once', () => {
    expect(parseSpokenEntry('500 advance diya', 'per_day', today)).toEqual([{ kind: 'payment', day: '2026-12-02', amount: 500, paymentKind: 'advance' }])
    expect(parseSpokenEntry('kal aath sau rupaye mile', 'per_day', today)).toEqual([{ kind: 'payment', day: '2026-12-01', amount: 800, paymentKind: 'wage' }])
    expect(parseSpokenEntry('कल 1600 रुपये मिले', 'per_day', today)[0]).toMatchObject({ kind: 'payment', amount: 1600, day: '2026-12-01' })
    expect(parseSpokenEntry('paid 1200 today', 'per_day', today)).toEqual([{ kind: 'payment', day: '2026-12-02', amount: 1200, paymentKind: 'wage' }])
    const both = parseSpokenEntry('aaj kaam kiya aur 300 kharchi mili', 'per_day', today)
    expect(both).toContainEqual({ kind: 'payment', day: '2026-12-02', amount: 300, paymentKind: 'advance' })
    expect(both).toContainEqual({ kind: 'work', day: '2026-12-02', units: 1 })
  })
  it('fixed job only counts as done when it is said to be done', () => {
    expect(parseSpokenEntry('kaam pura ho gaya', 'fixed_job', today)).toEqual([{ kind: 'work', day: '2026-12-02', units: 1 }])
    expect(parseSpokenEntry('aaj kaam kiya', 'fixed_job', today)).toEqual([])
  })
  it('a weekday means the last one', () => {
    expect(parseSpokenEntry('somvar ko kaam kiya', 'per_day', today)[0].day).toBe('2026-11-30')
  })
})

describe('buildDashboard', () => {
  it('adds up what is owed, this week’s days and the next payment day', async () => {
    const a = pact({}, 'ZBN-2026-0001')
    const b = pact({ worker_name: 'Sunita', rate_amount: 9000, rate_unit: 'per_month', duration: '6 mahine', settlement_day: 'Har mahine ki 5 tareekh' }, 'ZBN-2026-0002')
    const chainA = await chainOf(a, [work('2026-11-30'), work('2026-12-01')])
    const d = buildDashboard([a, b], { [a.id]: chainA }, new Date(2026, 11, 1), new Set())
    expect(d.toPay).toBe(1600)
    expect(d.daysThisWeek).toBe(2)
    expect(d.active).toHaveLength(2)
    expect(d.nextPayment?.date.getDate()).toBe(5)
  })
})
