import { expect, it } from 'vitest'
import { rate, safetyMetrics } from './metrics'

const expected = {
  worker_name: 'A', employer_name: 'B', rate_amount: 500, rate_unit: 'per_day' as const,
  trade: null, duration: null, perks: [], settlement_day: null,
}
const draft = { ...expected, raw_transcript: '' }

it('counts multiple critical errors once, tracks role swaps and distinguishes omission from assertion', () => {
  const s = safetyMetrics([
    { expected, got: { ...draft, worker_name: ' a ' } },
    { expected, got: { ...draft, rate_amount: 900, rate_unit: 'per_month', employer_name: 'A', worker_name: 'B' } },
    { expected, got: { ...draft, worker_name: null, rate_unit: null } },
  ])
  expect(s.critical).toEqual(rate(1, 3))
  expect(s.swaps).toEqual(rate(1, 3))
  expect(s.roleAccuracy).toEqual(rate(1, 3))
  expect(s.pairPrecision).toEqual(rate(1, 2))
  expect(s.pairCoverage).toEqual(rate(2, 3))
  expect(s.pairAbstention).toEqual(rate(1, 3))
})

it('does not reward missing role labels or hide an incorrect partial wage', () => {
  const s = safetyMetrics([{ expected: { ...expected, worker_name: null, employer_name: null }, got: { ...draft, rate_amount: 1, rate_unit: null } }])
  expect(s.wrongAmount.count).toBe(1)
  expect(s.wrongParty.count).toBe(1)
  expect(s.roleAccuracy.fraction).toBeNull()
  expect(s.pairPrecision.ci95).toBeNull()
  expect(rate(0, 40).ci95?.[1]).toBeCloseTo(0.0876, 4)
  expect(rate(40, 40).ci95?.[1]).toBe(1)
})
