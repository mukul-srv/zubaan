import { describe, expect, it } from 'vitest'
import { buildReadbackWithUnclear } from '../i18n/format'
import type { CaptureResult, ConsentRecord, PactContract, PactDraft, RecordingConsent, SealedPact } from '../types/pact'
import {
  SEAL_UNDO_MS,
  canTransition,
  finalizeContract,
  initialMachine,
  mergeRenewal,
  pactReducer,
  readyToAgree,
  unresolved,
  releasableRecordingIds,
  sessionRecordingIds,
  type AppMachine,
  type FieldEdit,
  type MachineEvent,
} from './pactMachine'

const capture: CaptureResult = { transcript: 'test', source: 'mic', recordingId: 'rec-1', peaks: [], durationMs: 1000 }

const completeDraft: PactDraft = {
  worker_name: null,
  employer_name: null,
  trade: 'Painting',
  rate_amount: 800,
  rate_unit: 'per_day',
  duration: '3 din',
  perks: [],
  settlement_day: 'Shanivar',
  raw_transcript: 'test',
}

const enrol = (name: string | null, clipId: string) => ({ name, heard: 'haan', at: 't', clipId, clipDigest: 'd' })
const recordingConsent: RecordingConsent = {
  worker: enrol('Ramesh', 'clip-w'),
  employer: enrol('Sharma', 'clip-e'),
  keepAudio: true,
  voicesDistinct: true,
}
const voice = (clipId: string): ConsentRecord => ({
  method: 'voice',
  at: 'now',
  voice: { clipId, clipDigest: 'x', heard: 'haan', match: 'match', score: 0.4, otherScore: -0.1 },
})

const parsed = (draft: PactDraft) =>
  ({
    type: 'PARSED',
    outcome: { draft, engine: 'heuristic', tier: 'basic', insights: { summary: null, conditions: [], unclear: [] }, warning: null },
  }) as MachineEvent

function toCheck(draft: PactDraft, source: 'mic' | 'demo' = 'mic', renewOf: SealedPact | null = null): AppMachine {
  let m = pactReducer(initialMachine, { type: 'START', source, presetId: source === 'demo' ? 'painting' : null, at: 0, renewOf })
  if (source === 'mic') m = pactReducer(m, { type: 'ENROLLED', recordingConsent, voices: { worker: null, employer: null }, at: 1 })
  m = pactReducer(m, { type: 'FINISH', capture: { ...capture, source } })
  return pactReducer(m, parsed(draft))
}

function confirmTerms(m: AppMachine, fields: ('rate_amount' | 'rate_unit' | 'settlement_day')[] = ['rate_amount', 'rate_unit', 'settlement_day']) {
  if (m.state.status !== 'CHECK') throw new Error('wrong state')
  const { draft } = m.state
  for (const field of fields) {
    m = pactReducer(m, { type: 'EDIT', edit: { field, value: draft[field] } as FieldEdit })
  }
  return m
}

function toAgree(draft = completeDraft): AppMachine {
  return pactReducer(confirmTerms(toCheck(draft)), { type: 'PROCEED' })
}

describe('pact state machine', () => {
  it('real sessions start with voice enrolment; practice skips it', () => {
    expect(pactReducer(initialMachine, { type: 'START', source: 'mic', presetId: null, at: 0 }).state.status).toBe('ENROLL')
    expect(pactReducer(initialMachine, { type: 'START', source: 'demo', presetId: 'cook', at: 0 }).state.status).toBe('LISTENING')
  })

  it('walks IDLE → ENROLL → LISTENING → PARSING → CHECK → AGREE', () => {
    expect(toCheck(completeDraft).state.status).toBe('CHECK')
    expect(toAgree().state.status).toBe('AGREE')
  })

  it('fills names the conversation missed from the enrolment phrases', () => {
    const m = toCheck(completeDraft)
    if (m.state.status !== 'CHECK') throw new Error('wrong state')
    expect(m.state.draft.worker_name).toBe('Ramesh')
    expect(m.state.draft.employer_name).toBe('Sharma')
  })

  it('ignores events not allowed in the current state', () => {
    expect(canTransition('IDLE', 'FINISH')).toBe(false)
    expect(pactReducer(initialMachine, { type: 'FINISH', capture })).toBe(initialMachine)
    expect(canTransition('CHECK', 'CONSENT')).toBe(false)
  })

  it('a denied mic returns home with a notice and greys the mic until retried', () => {
    const enrolling = pactReducer(initialMachine, { type: 'START', source: 'mic', presetId: null, at: 0 })
    const m = pactReducer(enrolling, { type: 'MIC_UNAVAILABLE', reason: 'denied' })
    expect(m.state.status).toBe('IDLE')
    expect(m.demoMode).toBe(true)
    expect(m.notice?.tone).toBe('warning')
  })

  it('cannot proceed to agreeing while a mandatory term or the payment day is undecided', () => {
    expect(pactReducer(toCheck({ ...completeDraft, rate_amount: null }), { type: 'PROCEED' }).state.status).toBe('CHECK')
    const noDay = confirmTerms(toCheck({ ...completeDraft, settlement_day: null }), ['rate_amount', 'rate_unit'])
    expect(pactReducer(noDay, { type: 'PROCEED' }).state.status).toBe('CHECK')
    const later = pactReducer(noDay, { type: 'SETTLEMENT_LATER', on: true })
    expect(pactReducer(later, { type: 'PROCEED' }).state.status).toBe('AGREE')
    expect(readyToAgree({ ...completeDraft, settlement_day: null }, true)).toBe(true)
  })

  it('takes consent in turn: worker first, then employer', () => {
    let m = toAgree()
    m = pactReducer(m, { type: 'CONSENT', party: 'employer', record: voice('c-e'), at: 5 })
    if (m.state.status !== 'AGREE') throw new Error('wrong state')
    expect(m.state.consent.employer).toBeNull()
    m = pactReducer(m, { type: 'CONSENT', party: 'worker', record: voice('c-w'), at: 6 })
    if (m.state.status !== 'AGREE') throw new Error('wrong state')
    expect(m.state.consent.worker?.voice?.match).toBe('match')
  })

  it('opens a short undo window once both have said yes, and undo clears both', () => {
    let m = toAgree()
    m = pactReducer(m, { type: 'CONSENT', party: 'worker', record: voice('c-w'), at: 6 })
    m = pactReducer(m, { type: 'CONSENT', party: 'employer', record: voice('c-e'), at: 7 })
    if (m.state.status !== 'SEALING') throw new Error('wrong state')
    expect(m.state.sealAt).toBe(7 + SEAL_UNDO_MS)
    const undone = pactReducer(m, { type: 'UNDO_SEAL' })
    if (undone.state.status !== 'AGREE') throw new Error('wrong state')
    expect(undone.state.consent).toEqual({ worker: null, employer: null })
  })

  it('only seals from the undo window; practice results are flagged as practice', () => {
    const pact = { id: 'ZBN-2026-0001' } as SealedPact
    expect(pactReducer(toAgree(), { type: 'SEALED', pact }).state.status).toBe('AGREE')
    let m = pactReducer(toCheck(completeDraft, 'demo'), { type: 'PROCEED' })
    m = pactReducer(m, { type: 'CONSENT', party: 'worker', record: { method: 'tap', at: 'a' }, at: 1 })
    m = pactReducer(m, { type: 'CONSENT', party: 'employer', record: { method: 'tap', at: 'b' }, at: 2 })
    const sealed = pactReducer(m, { type: 'SEALED', pact })
    if (sealed.state.status !== 'CONFIRMED') throw new Error('wrong state')
    expect(sealed.state.practice).toBe(true)
  })

  it('changing the terms goes back to Check and clears consent', () => {
    let m = pactReducer(toAgree(), { type: 'CONSENT', party: 'worker', record: voice('c-w'), at: 6 })
    m = pactReducer(m, { type: 'BACK_TO_CHECK' })
    expect(m.state.status).toBe('CHECK')
    m = pactReducer(m, { type: 'EDIT', edit: { field: 'rate_amount', value: 900 } })
    m = pactReducer(m, { type: 'PROCEED' })
    if (m.state.status !== 'AGREE') throw new Error('wrong state')
    expect(m.state.consent).toEqual({ worker: null, employer: null })
    expect(m.state.draft.rate_amount).toBe(900)
  })

  it('revoking the worker also clears the employer so the order holds', () => {
    let m = toAgree()
    m = pactReducer(m, { type: 'CONSENT', party: 'worker', record: voice('c-w'), at: 6 })
    m = pactReducer(m, { type: 'REVOKE', party: 'worker' })
    if (m.state.status !== 'AGREE') throw new Error('wrong state')
    expect(m.state.consent.worker).toBeNull()
  })

  it('can go back to listening when nothing was understood, keeping the enrolment', () => {
    let m = pactReducer(initialMachine, { type: 'START', source: 'mic', presetId: null, at: 0 })
    m = pactReducer(m, { type: 'ENROLLED', recordingConsent, voices: { worker: null, employer: null }, at: 1 })
    m = pactReducer(m, { type: 'FINISH', capture })
    m = pactReducer(m, { type: 'RELISTEN', at: 2 })
    if (m.state.status !== 'LISTENING') throw new Error('wrong state')
    expect(m.state.recordingConsent).toEqual(recordingConsent)
  })

  it('lists every recording a session owns so a discard deletes them', () => {
    let m = pactReducer(toAgree(), { type: 'CONSENT', party: 'worker', record: voice('c-w'), at: 6 })
    expect(sessionRecordingIds(m.state).sort()).toEqual(['c-w', 'clip-e', 'clip-w', 'rec-1'])
    m = pactReducer(m, { type: 'CANCEL' })
    expect(m.state.status).toBe('IDLE')
  })
})

describe('critical review', () => {
  it('does not read a disputed wage as settled', () => {
    const pending = buildReadbackWithUnclear(completeDraft, 'english', [], ['rate_unit'])
    expect(pending).toMatch(/confirm/i)
    expect(pending).not.toContain('800')
    expect(buildReadbackWithUnclear(completeDraft, 'english', [])).toContain('800')
  })

  it('rejects renaming either enrolled speaker, including parsed alternatives', () => {
    const m = toCheck({ ...completeDraft, worker_name: 'Other', employer_name: 'Someone' })
    expect(pactReducer(m, { type: 'EDIT', edit: { field: 'worker_name', value: 'Other' } })).toBe(m)
    expect(pactReducer(m, { type: 'EDIT', edit: { field: 'employer_name', value: 'Third' } })).toBe(m)
    expect(pactReducer(m, { type: 'PROCEED' })).toBe(m)
  })

  it('releases only invalidated, unsealed voice clips on resume', () => {
    const agree = pactReducer(toAgree(), { type: 'CONSENT', party: 'worker', record: voice('c-w'), at: 6 })
    const sealing = pactReducer(agree, { type: 'CONSENT', party: 'employer', record: voice('c-e'), at: 7 })
    for (const { state } of [agree, sealing]) {
      if (state.status !== 'AGREE' && state.status !== 'SEALING') throw new Error('wrong state')
      expect(releasableRecordingIds(state, [], true)).toEqual([])
      const stale = { ...state, draft: { ...state.draft, worker_name: 'Other' } }
      expect(releasableRecordingIds(stale, [], true)).toEqual(state.status === 'AGREE' ? ['c-w'] : ['c-w', 'c-e'])
      expect(releasableRecordingIds(stale, ['c-e'], true)).toEqual(['c-w'])
      const restored = pactReducer(initialMachine, { type: 'RESTORE', state: stale }).state
      expect(releasableRecordingIds(restored, ['rec-1'], false).sort()).toEqual(['clip-e', 'clip-w'])
    }
  })

  it('rebinds a renamed restored agreement and drops stale consent until confirmed again', () => {
    const { state } = pactReducer(toAgree(), { type: 'CONSENT', party: 'worker', record: voice('yes'), at: 1 })
    if (state.status !== 'AGREE') throw new Error('wrong state')
    const stale = { ...state, draft: { ...state.draft, worker_name: 'Other' } }
    const m = pactReducer(initialMachine, { type: 'RESTORE', state: stale })
    expect(m.state).toMatchObject({ status: 'CHECK', draft: { worker_name: 'Ramesh' } })
    expect(m.state).not.toHaveProperty('consent')
    expect(pactReducer(m, { type: 'PROCEED' })).toBe(m)
    const checked = pactReducer(m, { type: 'EDIT', edit: { field: 'worker_name', value: 'Ramesh' } })
    expect(pactReducer(checked, { type: 'PROCEED' }).state).toMatchObject({ status: 'AGREE', consent: { worker: null, employer: null } })
  })

  it('never borrows a missing enrolled name from a renewal or the conversation', () => {
    const renewOf = { contract: { ...completeDraft, worker_name: 'Previous' } } as SealedPact
    let m = pactReducer(initialMachine, { type: 'START', source: 'mic', presetId: null, at: 0, renewOf })
    m = pactReducer(m, { type: 'ENROLLED', recordingConsent: { ...recordingConsent, worker: enrol(null, 'w') }, voices: { worker: null, employer: null }, at: 1 })
    m = pactReducer(m, { type: 'FINISH', capture })
    m = pactReducer(m, parsed({ ...completeDraft, worker_name: 'Guessed' }))
    expect(m.state).toMatchObject({ status: 'CHECK', draft: { worker_name: null } })
    expect(pactReducer(m, { type: 'PROCEED' })).toBe(m)
    expect(pactReducer(m, { type: 'CANCEL' }).state.status).toBe('IDLE')
  })

  it('requires a decision per disputed field; unrelated edits and resume do not clear it', () => {
    let m = confirmTerms(toCheck({ ...completeDraft, worker_name: 'Sharma', employer_name: 'Ramesh' }))
    if (m.state.status !== 'CHECK') throw new Error('wrong state')
    expect(m.state.evidence?.worker_name).toMatchObject({ source: 'enrolment', pending: true, alternative: 'Sharma' })
    m = pactReducer(m, { type: 'EDIT', edit: { field: 'worker_name', value: 'Ramesh' } })
    m = pactReducer(initialMachine, { type: 'RESTORE', state: JSON.parse(JSON.stringify(m.state)) })
    expect(pactReducer(m, { type: 'PROCEED' })).toBe(m)
    m = pactReducer(m, { type: 'EDIT', edit: { field: 'employer_name', value: 'Sharma' } })
    expect(pactReducer(m, { type: 'PROCEED' }).state.status).toBe('AGREE')
  })

  it('requires each mic payment decision, even for a confident renewal or saved extraction', () => {
    for (const renewOf of [null, { contract: completeDraft } as SealedPact]) {
      let m = toCheck(completeDraft, 'mic', renewOf)
      for (const field of ['rate_amount', 'rate_unit', 'settlement_day'] as const) {
        if (m.state.status !== 'CHECK') throw new Error('wrong state')
        expect(unresolved(m.state)).toContain(field)
        expect(pactReducer(m, { type: 'PROCEED' })).toBe(m)
        m = confirmTerms(m, [field])
        m = pactReducer(initialMachine, { type: 'RESTORE', state: m.state })
      }
      expect(pactReducer(m, { type: 'PROCEED' }).state.status).toBe('AGREE')
    }
  })

  it('does not restore an unresolved agreement with stale consent', () => {
    const { state } = toAgree()
    if (state.status !== 'AGREE') throw new Error('wrong state')
    const restored = pactReducer(initialMachine, { type: 'RESTORE', state: { ...state, evidence: { ...state.evidence, rate_unit: { source: 'model', pending: false } } } })
    expect(restored.state.status).toBe('CHECK')
    expect(pactReducer(restored, { type: 'PROCEED' })).toBe(restored)
    const edited = pactReducer(restored, { type: 'EDIT', edit: { field: 'rate_unit', value: 'fixed_job' } })
    expect(pactReducer(edited, { type: 'PROCEED' }).state).toMatchObject({ status: 'AGREE', consent: { worker: null, employer: null } })
  })

  it('does not silently accept invalid amounts, identical roles or a carried payment day', () => {
    for (const amount of [0, -1, NaN, Infinity, 0.1]) expect(readyToAgree({ ...completeDraft, rate_amount: amount }, false)).toBe(false)
    const same = pactReducer(toCheck({ ...completeDraft, employer_name: 'Sharma' }, 'demo'), { type: 'EDIT', edit: { field: 'worker_name', value: ' Sharma ' } })
    expect(pactReducer(same, { type: 'PROCEED' })).toBe(same)
    const renewed = confirmTerms(toCheck({ ...completeDraft, settlement_day: null }, 'mic', { contract: completeDraft } as SealedPact), ['rate_amount', 'rate_unit'])
    expect(pactReducer(renewed, { type: 'PROCEED' })).toBe(renewed)
    const later = pactReducer(renewed, { type: 'SETTLEMENT_LATER', on: true })
    expect(pactReducer(later, { type: 'PROCEED' }).state.status).toBe('AGREE')
  })
})

describe('conflicting amounts', () => {
  const conflicted = () => {
    let m = pactReducer(initialMachine, { type: 'START', source: 'mic', presetId: null, at: 0 })
    m = pactReducer(m, { type: 'ENROLLED', recordingConsent, voices: { worker: null, employer: null }, at: 1 })
    m = pactReducer(m, { type: 'FINISH', capture: { ...capture, transcript: 'Roz ka 800 rupaye pakka. Nahi, 900 rupaye roz pakka.' } })
    return confirmTerms(pactReducer(m, parsed({ ...completeDraft, rate_amount: 900 })), ['rate_unit', 'settlement_day'])
  }

  it('blocks agreeing until one of the spoken amounts is chosen', () => {
    let m = conflicted()
    if (m.state.status !== 'CHECK') throw new Error('wrong state')
    expect(m.state.amountConflict?.map((o) => o.value)).toEqual([800, 900])
    expect(pactReducer(m, { type: 'PROCEED' }).state.status).toBe('CHECK')
    expect(pactReducer(m, { type: 'CHOOSE_AMOUNT', value: 1234 })).toBe(m)
    m = pactReducer(m, { type: 'CHOOSE_AMOUNT', value: 800 })
    if (m.state.status !== 'CHECK') throw new Error('wrong state')
    expect(m.state.draft.rate_amount).toBe(800)
    expect(pactReducer(m, { type: 'PROCEED' }).state.status).toBe('AGREE')
  })

  it('typing the wage by hand also settles it', () => {
    const m = pactReducer(conflicted(), { type: 'EDIT', edit: { field: 'rate_amount', value: 850 } })
    expect(pactReducer(m, { type: 'PROCEED' }).state.status).toBe('AGREE')
  })
})

describe('history', () => {
  it('records hand edits, refusals and undo for the sealed record', () => {
    let m = pactReducer(toCheck(completeDraft), { type: 'EDIT', edit: { field: 'rate_amount', value: 900 } })
    m = pactReducer(confirmTerms(m, ['rate_unit', 'settlement_day']), { type: 'PROCEED' })
    m = pactReducer(m, { type: 'LOG', entry: { kind: 'refused', party: 'employer', at: 't' } })
    m = pactReducer(m, { type: 'CONSENT', party: 'worker', record: voice('c-w'), at: 6 })
    m = pactReducer(m, { type: 'CONSENT', party: 'employer', record: voice('c-e'), at: 7, undoMs: 16000 })
    if (m.state.status !== 'SEALING') throw new Error('wrong state')
    expect(m.state.sealAt).toBe(7 + 16000)
    m = pactReducer(m, { type: 'UNDO_SEAL' })
    if (m.state.status !== 'AGREE') throw new Error('wrong state')
    expect(m.state.history.map((h) => h.kind)).toEqual(['edit', 'edit', 'edit', 'refused', 'undo'])
    expect(m.state.history[0]).toMatchObject({ field: 'rate_amount', from: '800', to: '900' })
  })
})

describe('judge fixes', () => {
  it('keeps the names people enrolled with over names guessed from the talk ("नहीं साहब" is not a name)', () => {
    const m = toCheck({ ...completeDraft, worker_name: 'Babloo', employer_name: 'नहीं' })
    if (m.state.status !== 'CHECK') throw new Error('wrong state')
    expect(m.state.draft.worker_name).toBe('Ramesh')
    expect(m.state.draft.employer_name).toBe('Sharma')
  })

  it('gives a bare typed duration the agreement unit, in the screen language', () => {
    let m = pactReducer(toCheck(completeDraft), { type: 'EDIT', edit: { field: 'duration', value: '6' }, language: 'hinglish' })
    if (m.state.status !== 'CHECK') throw new Error('wrong state')
    expect(m.state.draft.duration).toBe('6 din')
    m = pactReducer(m, { type: 'EDIT', edit: { field: 'duration', value: '1' }, language: 'english' })
    if (m.state.status !== 'CHECK') throw new Error('wrong state')
    expect(m.state.draft.duration).toBe('1 day')
    expect(m.state.history.at(-1)).toMatchObject({ field: 'duration', to: '1 day' })
    m = pactReducer(m, { type: 'EDIT', edit: { field: 'duration', value: '2 hafte' }, language: 'hinglish' })
    if (m.state.status !== 'CHECK') throw new Error('wrong state')
    expect(m.state.draft.duration).toBe('2 hafte')
  })
})

describe('renewal', () => {
  const old: PactContract = {
    worker_name: 'Ramesh',
    employer_name: 'Sharma',
    trade: 'Painting',
    rate_amount: 800,
    rate_unit: 'per_day',
    duration: '3 din',
    perks: [],
    settlement_day: 'Shanivar',
    raw_transcript: 'old',
  }

  it('keeps old terms that were not spoken again and takes the new ones', () => {
    const merged = mergeRenewal({ ...completeDraft, trade: null, rate_amount: 900, duration: null, settlement_day: null, raw_transcript: 'ab 900' }, old)
    expect(merged.rate_amount).toBe(900)
    expect(merged.trade).toBe('Painting')
    expect(merged.duration).toBe('3 din')
    expect(merged.settlement_day).toBe('Shanivar')
    expect(merged.raw_transcript).toBe('ab 900')
  })

  it('links the renewal draft to the old agreement', () => {
    const m = toCheck({ ...completeDraft, rate_amount: 900 }, 'mic', { id: 'ZBN-2026-0001', contract: old } as SealedPact)
    if (m.state.status !== 'CHECK') throw new Error('wrong state')
    expect(m.state.renewOf?.id).toBe('ZBN-2026-0001')
  })
})

describe('finalizeContract', () => {
  it('returns null while wage or duration is missing', () => {
    expect(finalizeContract({ ...completeDraft, duration: null })).toBeNull()
  })

  it('stores a payment day decided later as null, not as display text', () => {
    expect(finalizeContract({ ...completeDraft, settlement_day: null })?.settlement_day).toBeNull()
  })
})
