import { expect, it } from 'vitest'
import { initialMachine, missingMandatory, pactReducer, settlementDecided, unresolved } from '../../../machine/pactMachine'
import { criticalEvidence } from '../../understanding'
import { parseHeuristic } from '../heuristic'
import { EMPTY_INSIGHTS } from '../validate'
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
    const { state } = pactReducer({
      ...initialMachine,
      state: {
        status: 'PARSING', source: 'mic', presetId: null, renewOf: null, recordingConsent: null,
        voices: { worker: null, employer: null },
        capture: { source: 'mic', transcript, recordingId: null, peaks: [], durationMs: 0 },
      },
    }, {
      type: 'PARSED',
      outcome: { draft, evidence: criticalEvidence(draft), engine: 'heuristic', tier: 'basic', insights: EMPTY_INSIGHTS, warning: null },
    })
    if (state.status !== 'CHECK') throw new Error('Expected offline review')
    const pending = unresolved(state)
    const missing = missingMandatory(state.draft)
    const amountWrong = draft.rate_amount !== null && draft.rate_amount !== expected.rate_amount
    const unitWrong = draft.rate_unit !== null && draft.rate_unit !== expected.rate_unit
    const amountPrompt = pending.includes('rate_amount') || missing.includes('rate_amount')
    const unitPrompt = pending.includes('rate_unit') || missing.includes('rate_unit')
    // Count each wage once; both wrong components need their own prompt.
    if (amountWrong || unitWrong) counts.wrongWages++
    if ((amountWrong && !amountPrompt) || (unitWrong && !unitPrompt)) counts.missedWages++
    if (draft.settlement_day !== null && settlement(draft.settlement_day) !== settlement(expected.settlement_day)) {
      counts.wrongSettlements++
      if (!pending.includes('settlement_day') && settlementDecided(state.draft, state.settlementLater)) counts.missedSettlements++
    }
  }
  return counts
}

for (const [name, rows] of [
  ['holdout', HOLDOUT],
  ['challenge', CHALLENGE],
] as const) {
  it(`limits wrong offline assertions without field-specific prompts: ${name}`, () => {
    const counts = measure(rows)
    console.info(name, counts)
    expect(counts.missedWages).toBe(0)
    expect(counts.missedSettlements).toBe(0)
  })
}
