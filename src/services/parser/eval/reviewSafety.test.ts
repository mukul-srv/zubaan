import { expect, it } from 'vitest'
import { missingMandatory, settlementDecided } from '../../../machine/pactMachine'
import { criticalEvidence } from '../../understanding'
import { findAmountConflict, parseHeuristic } from '../heuristic'
import { CHALLENGE } from './challenge'
import type { EvalItem } from './corpus'
import { HOLDOUT } from './corpus.holdout'

// Match score.ts text comparison, including null labels for unsupported assertions.
function settlement(value: string | null) {
  return value?.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase() ?? null
}

// First offline review, before edits or deferral. An unrelated blocker is not a
// prompt to correct this term. Neither a prompt nor its absence measures consent.
function measure(rows: readonly EvalItem[]) {
  const counts = { drafts: rows.length, wrongWages: 0, missedWages: 0, wrongSettlements: 0, missedSettlements: 0 }
  for (const { transcript, language, expected } of rows) {
    const draft = parseHeuristic(transcript, language)
    const evidence = criticalEvidence(draft)
    const missing = missingMandatory(draft)
    // The machine detects competing amounts in Hinglish regardless of display language.
    const conflict = findAmountConflict(transcript, 'hinglish')
    const amountWrong = draft.rate_amount !== null && draft.rate_amount !== expected.rate_amount
    const unitWrong = draft.rate_unit !== null && draft.rate_unit !== expected.rate_unit
    const amountPrompt = evidence.rate_amount?.pending || conflict || missing.includes('rate_amount')
    const unitPrompt = evidence.rate_unit?.pending || missing.includes('rate_unit')
    // Count each wage once; both wrong components need their own prompt.
    if (amountWrong || unitWrong) counts.wrongWages++
    if ((amountWrong && !amountPrompt) || (unitWrong && !unitPrompt)) counts.missedWages++
    if (draft.settlement_day !== null && settlement(draft.settlement_day) !== settlement(expected.settlement_day)) {
      counts.wrongSettlements++
      if (!evidence.settlement_day?.pending && settlementDecided(draft, false)) counts.missedSettlements++
    }
  }
  return counts
}

// Frozen aggregate ceilings, not safety targets. Keep coverage gates separate.
for (const [name, rows, wages, settlements] of [
  ['holdout', HOLDOUT, 0, 4],
  ['challenge', CHALLENGE, 12, 0],
] as const) {
  it(`limits wrong offline assertions without field-specific prompts: ${name}`, () => {
    const counts = measure(rows)
    console.info(name, counts)
    expect(counts.missedWages).toBeLessThanOrEqual(wages)
    expect(counts.missedSettlements).toBeLessThanOrEqual(settlements)
  })
}
