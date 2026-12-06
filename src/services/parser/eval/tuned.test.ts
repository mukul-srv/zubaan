import { describe, expect, it } from 'vitest'
import { TUNED } from './corpus.tuned'
import { TUNED2 } from './corpus.tuned2'
import { scoreCorpus } from './score'

/**
 * Gate on the 80 conversations the parser WAS tuned on (the two former holdouts). This guards against regressions in
 * the fixes; it says nothing about unseen speech, which is what holdout.test.ts measures. Floors are the measured
 * value rounded down to a whole percent.
 */
const FLOOR = { overall: 92, fullyCorrect: 60 }

describe('rule parser on the tuned sets', () => {
  const report = scoreCorpus([...TUNED, ...TUNED2])

  it('sets are well formed', () => {
    expect(report.items).toBe(80)
    expect(new Set([...TUNED, ...TUNED2].map((c) => c.id)).size).toBe(80)
  })

  it('does not regress', () => {
    expect((100 * report.overall.correct) / report.overall.total).toBeGreaterThanOrEqual(FLOOR.overall)
    expect((100 * report.fullyCorrect.correct) / report.fullyCorrect.total).toBeGreaterThanOrEqual(FLOOR.fullyCorrect)
    expect(report.schemaInvalid).toBe(0)
  })
})
