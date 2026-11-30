import { describe, expect, it } from 'vitest'
import type { CaptureResult, PactDraft, SealedPact } from '../types/pact'
import { canTransition, finalizeContract, initialMachine, pactReducer, PENDING_TERM, type AppMachine } from './pactMachine'

const capture: CaptureResult = { transcript: 'test', source: 'demo', recordingId: null, peaks: [], durationMs: 1000 }

const completeDraft: PactDraft = {
  worker_name: 'Ramesh',
  employer_name: null,
  trade: 'Painting',
  rate_amount: 800,
  rate_unit: 'per_day',
  duration: '3 din',
  perks: [],
  settlement_day: null,
  raw_transcript: 'test',
}

function toReview(draft: PactDraft): AppMachine {
  let m = pactReducer(initialMachine, { type: 'START', source: 'demo', presetId: 'painting', at: 0 })
  m = pactReducer(m, { type: 'FINISH', capture })
  return pactReducer(m, { type: 'PARSED', outcome: { draft, engine: 'heuristic', tier: 'basic', insights: { summary: null, conditions: [], unclear: [] }, warning: null } })
}

describe('pact state machine', () => {
  it('walks the happy path IDLE → LISTENING → PARSING → REVIEW', () => {
    const m = toReview(completeDraft)
    expect(m.state.status).toBe('REVIEW_AND_READBACK')
  })

  it('ignores events not allowed in the current state', () => {
    expect(canTransition('IDLE', 'FINISH')).toBe(false)
    const m = pactReducer(initialMachine, { type: 'FINISH', capture })
    expect(m).toBe(initialMachine)
  })

  it('switches to demo mode when the mic is denied', () => {
    const listening = pactReducer(initialMachine, { type: 'START', source: 'mic', presetId: null, at: 0 })
    const m = pactReducer(listening, { type: 'MIC_UNAVAILABLE', reason: 'denied' })
    expect(m.state.status).toBe('IDLE')
    expect(m.demoMode).toBe(true)
    expect(m.notice?.tone).toBe('warning')
  })

  it('blocks consent while mandatory terms are pending', () => {
    const m = pactReducer(toReview({ ...completeDraft, rate_amount: null }), {
      type: 'CONSENT',
      party: 'worker',
      method: 'tap',
      at: 'now',
    })
    if (m.state.status !== 'REVIEW_AND_READBACK') throw new Error('wrong state')
    expect(m.state.consent.worker).toBeNull()
  })

  it('resets both consents when a term is edited', () => {
    let m = toReview(completeDraft)
    m = pactReducer(m, { type: 'CONSENT', party: 'worker', method: 'tap', at: 't1' })
    m = pactReducer(m, { type: 'CONSENT', party: 'employer', method: 'voice', at: 't2' })
    m = pactReducer(m, { type: 'EDIT', edit: { field: 'rate_amount', value: 900 } })
    if (m.state.status !== 'REVIEW_AND_READBACK') throw new Error('wrong state')
    expect(m.state.consent).toEqual({ worker: null, employer: null })
    expect(m.state.draft.rate_amount).toBe(900)
  })

  it('only seals after dual consent', () => {
    const pact = { id: 'ZBN-2026-0001' } as SealedPact
    let m = toReview(completeDraft)
    m = pactReducer(m, { type: 'CONSENT', party: 'worker', method: 'tap', at: 't1' })
    expect(pactReducer(m, { type: 'SEALED', pact }).state.status).toBe('REVIEW_AND_READBACK')
    m = pactReducer(m, { type: 'CONSENT', party: 'employer', method: 'tap', at: 't2' })
    expect(pactReducer(m, { type: 'SEALED', pact }).state.status).toBe('CONFIRMED')
  })
})

describe('finalizeContract', () => {
  it('returns null while wage or duration is missing', () => {
    expect(finalizeContract({ ...completeDraft, duration: null })).toBeNull()
  })

  it('marks an unspoken settlement day as pending agreement', () => {
    expect(finalizeContract(completeDraft)?.settlement_day).toBe(PENDING_TERM)
  })
})
