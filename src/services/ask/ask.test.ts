import { describe, expect, it } from 'vitest'
import type { Language, LedgerEntry, SealedPact } from '../../types/pact'
import { buildEntry } from '../ledger/chain'
import { computeHisaab } from '../ledger/derive'
import { answerQuestion, detectIntent } from './ask'
import { normalizeForParsing } from '../../lib/hindi'

const mk = (id: string, over: Partial<SealedPact['contract']>): SealedPact =>
  ({
    id,
    fingerprint: id.padEnd(64, '0').replace(/[^0-9a-f]/g, 'a'),
    createdAt: '2026-11-25T10:00:00.000Z',
    language: 'hinglish',
    contract: { worker_name: 'Ramesh', employer_name: 'Sharma', trade: 'Painting (Putai)', rate_amount: 800, rate_unit: 'per_day', duration: '6 din', perks: [], settlement_day: 'Shanivar', raw_transcript: '', ...over },
  }) as SealedPact

const ramesh = mk('ZBN-2026-0001', {})
const sunita = mk('ZBN-2026-0002', { worker_name: 'Sunita', employer_name: 'Mehra', trade: 'Khana Banana (Cook)', rate_amount: 9000, rate_unit: 'per_month', duration: 'Lagataar', settlement_day: 'Har mahine ki 5 tareekh' })
const imran = mk('ZBN-2026-0003', { worker_name: 'Imran', employer_name: 'Gupta', trade: 'Carpentry (Badhai)', rate_amount: 12000, rate_unit: 'fixed_job', duration: '2 hafte', settlement_day: 'Kaam khatam hone par' })
const pacts = [ramesh, sunita, imran]
const now = new Date(2026, 11, 2, 20) // Wed 2 Dec 2026

async function ledgerOf(): Promise<Record<string, LedgerEntry[]>> {
  const out: Record<string, LedgerEntry[]> = {}
  const add = async (p: SealedPact, rows: Parameters<typeof buildEntry>[2][]) => {
    const chain: LedgerEntry[] = []
    for (const r of rows) chain.push(await buildEntry(p, chain, r, null))
    out[p.id] = chain
  }
  const c = { source: 'tap' as const, confirmedBy: null }
  await add(ramesh, [
    { kind: 'payment', day: '2026-11-28', amount: 1000, paymentKind: 'advance', ...c },
    { kind: 'work', day: '2026-11-30', units: 1, ...c },
    { kind: 'work', day: '2026-12-01', units: 1, ...c },
    { kind: 'work', day: '2026-12-02', units: 0.5, ...c },
  ])
  await add(sunita, [
    { kind: 'work', day: '2026-11-25', units: 1, ...c },
    { kind: 'payment', day: '2026-11-26', amount: 9000, paymentKind: 'wage', ...c },
    { kind: 'payment', day: '2026-11-30', amount: 2000, paymentKind: 'advance', ...c },
  ])
  await add(imran, [{ kind: 'payment', day: '2026-11-27', amount: 4000, paymentKind: 'advance', ...c }])
  return out
}

/** Verify gate: every rupee figure in an answer must be one the records produce. */
function allowedAmounts(ledger: Record<string, LedgerEntry[]>): Set<number> {
  const out = new Set<number>()
  let toPay = 0
  for (const p of pacts) {
    const h = computeHisaab(p, ledger[p.id] ?? [])
    for (const n of [h.balance, -h.balance, h.paid, h.advances, h.earned, p.contract.rate_amount, 0]) out.add(n)
    for (const r of ledger[p.id] ?? []) if (r.amount) out.add(r.amount)
    if (h.balance > 0) toPay += h.balance
  }
  out.add(toPay)
  return out
}
const rupees = (text: string) => [...text.matchAll(/₹([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, '')))

describe('Ask Zubaan', () => {
  it('reads the intent of common questions in three languages', () => {
    const cases: [string, string][] = [
      ['Ramesh ka kitna baaki hai?', 'balance'],
      ['रमेश का कितना बाकी है?', 'balance'],
      ['How much is Ramesh owed?', 'balance'],
      ['Ramesh ne kitne din kaam kiya?', 'days'],
      ['रमेश ने कितने दिन काम किया?', 'days'],
      ['Sunita ko kitna paisa mila?', 'paid'],
      ['agla paisa kab dena hai', 'next'],
      ['When is the next payment?', 'next'],
      ['is hafte kitna kaam hua', 'week'],
      ['kitne samjhaute chal rahe hain', 'active'],
      ['Imran ki mazdoori kitni tay hui', 'rate'],
      ['Sunita ki aakhri entry', 'last'],
    ]
    for (const [q, intent] of cases) expect(detectIntent(normalizeForParsing(q)), q).toBe(intent)
  })

  it('answers from the records, with only numbers the records hold', async () => {
    const ledger = await ledgerOf()
    const allowed = allowedAmounts(ledger)
    const languages: Language[] = ['hinglish', 'hindi', 'english']
    const questions = [
      'Ramesh ka kitna baaki hai?', 'रमेश का कितना बाकी है?', 'kitna baaki hai', 'Sunita ko kitna mila', 'Imran ka hisaab baaki',
      'agla paisa kab', 'is hafte kitna kaam', 'kitne samjhaute chal rahe', 'Imran ki mazdoori', 'Ramesh ki aakhri entry', 'Ramesh ne kitne din kaam kiya',
    ]
    for (const language of languages) {
      for (const q of questions) {
        const a = answerQuestion(q, pacts, ledger, language, now)
        expect(a.intent, q).not.toBeNull()
        for (const n of rupees(a.text)) expect(allowed.has(n), `${q} → ${a.text}`).toBe(true)
      }
    }
  })

  it('gets the figures right', async () => {
    const ledger = await ledgerOf()
    // Ramesh: 2.5 days × 800 = 2000 earned, 1000 advance → 1000 due.
    expect(answerQuestion('Ramesh ka kitna baaki hai?', pacts, ledger, 'english', now).text).toBe('Ramesh is owed ₹1,000 by Sharma.')
    expect(answerQuestion('Ramesh ne kitne din kaam kiya?', pacts, ledger, 'english', now).text).toBe('Ramesh has worked 2.5 days for Sharma.')
    // Sunita: 1 month 9000 earned, 11000 paid → 2000 ahead. Imran: job not done, 4000 ahead.
    expect(answerQuestion('Sunita ka baaki', pacts, ledger, 'english', now).text).toBe('Sunita has been paid ₹2,000 ahead; nothing is due now.')
    expect(answerQuestion('kitna baaki hai', pacts, ledger, 'english', now).text).toBe('₹1,000 is due in total: Ramesh ₹1,000.')
    expect(answerQuestion('is hafte kitna kaam hua', pacts, ledger, 'english', now).text).toBe('2.5 day(s) of work were recorded this week.')
    const next = answerQuestion('agla paisa kab', pacts, ledger, 'english', now)
    expect(next.text).toContain('Ramesh')
    expect(next.text).toContain('Sat')
    expect(next.pactId).toBe(ramesh.id)
  })

  it('says so when a name or a question is not understood, and with no data', async () => {
    const ledger = await ledgerOf()
    expect(answerQuestion('Mohan ka kitna baaki hai', pacts, ledger, 'english', now).text).toBe('No agreement found with the name "Mohan".')
    expect(answerQuestion('mausam kaisa hai', pacts, ledger, 'english', now).intent).toBeNull()
    expect(answerQuestion('kitna baaki', [], {}, 'english', now).text).toContain('no agreements')
  })
})
