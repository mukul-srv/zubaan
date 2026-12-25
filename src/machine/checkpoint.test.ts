import { describe, expect, it } from 'vitest'
import { restoreCheckpoint, serializeCheckpoint } from './checkpoint'
import { initialMachine, pactReducer, releasableRecordingIds, SEAL_UNDO_MS, type AppMachine, type MachineEvent, type MachineState } from './pactMachine'
import type { CaptureResult, ConsentRecord, ParseOutcome } from '../types/pact'

const capture: CaptureResult = { transcript: 'painter 800 roz do hafte hisaab shanivar', source: 'mic', recordingId: 'r1', peaks: [1], durationMs: 5 }
const outcome: ParseOutcome = {
  draft: { worker_name: 'Raju', employer_name: 'Verma', trade: 'Painter', rate_amount: 800, rate_unit: 'per_day', duration: '2 hafte', perks: [], settlement_day: 'Shanivar', raw_transcript: capture.transcript },
  engine: 'heuristic',
  tier: 'basic',
  insights: { summary: null, conditions: [], unclear: [] },
  warning: null,
}
const yes = (): ConsentRecord => ({ method: 'tap', at: 'now' })

const run = (events: MachineEvent[]): AppMachine => events.reduce(pactReducer, initialMachine)

const ENROLLED: MachineEvent = {
  type: 'ENROLLED',
  at: 2,
  voices: { worker: { v: 1, vector: [0.1, 0.2], voicedFrames: 9, sampleRate: 16000 }, employer: null },
  recordingConsent: {
    worker: { name: 'Raju', heard: 'haan', at: 'now', clipId: 'worker', clipDigest: 'w' },
    employer: { name: 'Verma', heard: 'haan', at: 'now', clipId: 'employer', clipDigest: 'e' },
    keepAudio: true,
    voicesDistinct: true,
  },
}
const start: MachineEvent = { type: 'START', source: 'mic', presetId: null, at: 1 }
const toCheck: MachineEvent[] = [start, ENROLLED, { type: 'FINISH', capture }, { type: 'PARSED', outcome }]
const toAgree: MachineEvent[] = [
  ...toCheck,
  { type: 'EDIT', edit: { field: 'rate_amount', value: 800 } },
  { type: 'EDIT', edit: { field: 'rate_unit', value: 'per_day' } },
  { type: 'EDIT', edit: { field: 'settlement_day', value: 'Shanivar' } },
  { type: 'PROCEED' },
]
const steps: Record<string, MachineEvent[]> = {
  ENROLL: [start],
  LISTENING: [start, ENROLLED],
  PARSING: [start, ENROLLED, { type: 'FINISH', capture }],
  CHECK: toCheck,
  AGREE: toAgree,
  SEALING: [...toAgree, { type: 'CONSENT', party: 'worker', record: yes(), at: 3 }, { type: 'CONSENT', party: 'employer', record: yes(), at: 4 }],
}

const roundTrip = (state: MachineState, now = 1000) => restoreCheckpoint(JSON.parse(JSON.stringify(serializeCheckpoint(state))), now)

describe('checkpoint', () => {
  for (const [status, events] of Object.entries(steps)) {
    it(`${status} round-trips through JSON`, () => {
      const { state } = run(events)
      expect(state.status).toBe(status)
      const back = roundTrip(state)
      expect(back?.status).toBe(status)
      if (status === 'CHECK' || status === 'AGREE' || status === 'PARSING') expect(back).toEqual(state)
      if (status === 'ENROLL' || status === 'LISTENING') expect(back).toEqual({ ...state, startedAt: 1000 })
    })
  }

  it('SEALING resumes with a fresh undo window and is not saving', () => {
    const { state } = run(steps.SEALING)
    const back = roundTrip({ ...state, saving: true } as MachineState, 5000)
    expect(back).toMatchObject({ status: 'SEALING', sealAt: 5000 + SEAL_UNDO_MS, saving: false })
  })

  it('does not save practice runs, idle or confirmed', () => {
    expect(serializeCheckpoint({ status: 'IDLE' })).toBeNull()
    expect(serializeCheckpoint(run([{ type: 'START', source: 'demo', presetId: null, at: 1 }]).state)).toBeNull()
  })

  it('still loads a v1 CHECK draft', () => {
    const { state } = run(steps.CHECK)
    expect(restoreCheckpoint({ v: 1, state })?.status).toBe('CHECK')
  })

  it.each(['AGREE', 'SEALING'])('cannot resume %s using draft names without enrolment', (status) => {
    const state = run(steps[status]).state
    const saved = restoreCheckpoint({ v: status === 'AGREE' ? 1 : 2, state: { ...state, recordingConsent: null } })
    if (!saved) throw new Error('Expected a readable checkpoint')
    const resumed = run([{ type: 'RESTORE', state: saved }, { type: 'PROCEED' }]).state
    expect(resumed).toMatchObject({ status: 'CHECK', draft: { worker_name: null, employer_name: null } })
    expect(resumed).not.toHaveProperty('consent')
  })

  it('resumes partial enrolment at CHECK and releases only dropped consent audio', () => {
    const state = run(steps.AGREE).state
    const saved = restoreCheckpoint({ v: 2, state: {
      ...state, recordingConsent: { worker: ENROLLED.recordingConsent.worker },
      consent: { worker: { voice: { clipId: 'agreement' } }, employer: null },
    } })
    if (!saved) throw new Error('Expected a readable checkpoint')
    expect(releasableRecordingIds(saved, [], true)).toEqual(['agreement'])
    expect(run([{ type: 'RESTORE', state: saved }, { type: 'PROCEED' }]).state).toMatchObject({
      status: 'CHECK', draft: { worker_name: 'Raju', employer_name: null },
    })
  })

  it('discards partial enrolment without deleting malformed or sealed recording IDs', () => {
    const state = run(steps.SEALING).state
    const saved = restoreCheckpoint({ v: 2, state: {
      ...state, recordingConsent: { employer: ENROLLED.recordingConsent.employer },
      consent: { worker: { voice: { clipId: 42 } }, employer: { voice: { clipId: ' ' } } },
    } })
    if (!saved) throw new Error('Expected a readable checkpoint')
    expect(releasableRecordingIds(saved, ['r1'], false)).toEqual(['employer'])
  })

  it('returns null for corrupt, old or partial input', () => {
    const { state } = run(steps.AGREE)
    const broken = [
      null, 'x', 42, [], {}, { v: 3, state }, { v: 2, state: null }, { v: 2, state: { status: 'IDLE' } },
      { v: 2, state: { ...state, source: 'demo' } },
      { v: 2, state: { ...state, draft: null } },
      { v: 2, state: { ...state, consent: null } },
      { v: 2, state: { ...state, capture: {} } },
      { v: 2, state: { ...state, recordingConsent: { worker: { name: 42 } } } },
    ]
    for (const raw of broken) expect(restoreCheckpoint(raw)).toBeNull()
    const sealing = run(steps.SEALING).state
    expect(restoreCheckpoint({ v: 2, state: { ...sealing, consent: { worker: null, employer: null } } })).toBeNull()
  })
})
