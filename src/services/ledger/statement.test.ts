import { describe, expect, it } from 'vitest'
import { checkStatement, encodeStatement } from '../receipt/code'
import { buildSampleData } from '../sample/sampleData'
import { computeHisaab } from './derive'
import { buildStatement } from './statement'

// No IndexedDB in Node: deviceKeys() returns null and rows are unsigned, which the check reports as such.
describe('account statements (ZBH1)', () => {
  it('round-trips: the receipt and every row re-check on another phone', async () => {
    const { pacts, ledger } = await buildSampleData('english', new Date(2026, 11, 2))
    const pact = pacts[0]
    const chain = ledger[pact.id]
    const code = await encodeStatement(pact, chain)
    expect(code.startsWith('ZBH1.')).toBe(true)

    const fresh = await checkStatement(`Hi, here is the account\n${code}`, [], {})
    expect(fresh.status).toBe('checked')
    if (fresh.status !== 'checked') return
    expect(fresh.receipt.status).toBe('intact')
    expect(fresh.chain).toMatchObject({ ok: true, verified: chain.length })
    expect(fresh.local).toBe('not-found')

    const same = await checkStatement(code, pacts, ledger)
    expect(same.status === 'checked' && same.local).toBe('same')
    const longer = await checkStatement(code, pacts, { [pact.id]: [...chain, { ...chain[0], seq: 99, hash: 'x' }] })
    expect(longer.status === 'checked' && longer.local).toBe('longer-here')
  })

  it('a row edited inside the code is caught at that row', async () => {
    const { pacts, ledger } = await buildSampleData('english', new Date(2026, 11, 2))
    const pact = pacts[0]
    const chain = ledger[pact.id].map((r, i) => (i === 1 ? { ...r, units: 3 } : r))
    const result = await checkStatement(await encodeStatement(pact, chain), [], {})
    expect(result.status === 'checked' && result.chain.problem).toEqual({ seq: 2, kind: 'hash' })
  })

  it('rejects junk and truncated codes', async () => {
    expect((await checkStatement('ZBH1.abc', [], {})).status).toBe('invalid')
    expect((await checkStatement('no code here', [], {})).status).toBe('invalid')
  })

  it('writes a readable message with the totals and the code', async () => {
    const { pacts, ledger } = await buildSampleData('english', new Date(2026, 11, 2))
    const pact = pacts[0]
    const h = computeHisaab(pact, ledger[pact.id])
    const { text, code } = await buildStatement(pact, ledger[pact.id], h, 'english')
    expect(text).toContain('Ramesh ↔ Sharma')
    expect(text).toContain('Total: work ₹2,800, paid ₹1,000, ₹1,800 due')
    expect(text).toContain(code!)
  })
})
