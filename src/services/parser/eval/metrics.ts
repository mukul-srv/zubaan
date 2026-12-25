import type { PactDraft } from '../../../types/pact'
import type { Expected } from './corpus'

/** Wilson 95% interval, in proportions. No observations is not zero accuracy. */
export function rate(count: number, total: number) {
  if (!total) return { count, total, fraction: null, ci95: null }
  const z = 1.96
  const fraction = count / total
  const center = count + z * z / 2
  const radius = z * Math.sqrt(count * (1 - fraction) + z * z / 4)
  const denominator = total + z * z
  return { count, total, fraction, ci95: [count === 0 ? 0 : (center - radius) / denominator, count === total ? 1 : (center + radius) / denominator] }
}

function name(value: string | null) {
  return value?.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase() || null
}

/** One trial per conversation. Critical = asserted wrong wage component or wrong named party; omissions cost coverage/accuracy. */
export function safetyMetrics(rows: readonly { expected: Expected; got: PactDraft }[]) {
  let pairs = 0, exact = 0, critical = 0, wrongAmount = 0, wrongUnit = 0, wrongParty = 0, swaps = 0
  let named = 0, roles = 0, partial = 0
  for (const { expected, got } of rows) {
    const amountError = got.rate_amount !== null && got.rate_amount !== expected.rate_amount
    const unitError = got.rate_unit !== null && got.rate_unit !== expected.rate_unit
    if (amountError) wrongAmount++
    if (unitError) wrongUnit++
    if (got.rate_amount !== null && got.rate_unit !== null) {
      pairs++
      if (!amountError && !unitError) exact++
    } else if (got.rate_amount !== null || got.rate_unit !== null) partial++

    const worker = name(expected.worker_name), employer = name(expected.employer_name)
    const w = name(got.worker_name), e = name(got.employer_name)
    const partyError = (w !== null && w !== worker) || (e !== null && e !== employer)
    if (partyError) wrongParty++
    if (worker && employer && worker !== employer && w === employer && e === worker) swaps++
    if (worker || employer) {
      named++
      if (worker === w && employer === e) roles++
    }
    if (amountError || unitError || partyError) critical++
  }
  const n = rows.length
  return {
    critical: rate(critical, n), wrongAmount: rate(wrongAmount, n), wrongUnit: rate(wrongUnit, n),
    wrongParty: rate(wrongParty, n), swaps: rate(swaps, n), roleAccuracy: rate(roles, named),
    pairPrecision: rate(exact, pairs), pairCoverage: rate(pairs, n), pairRecall: rate(exact, n),
    pairAbstention: rate(n - pairs, n), partialRate: rate(partial, n),
  }
}
