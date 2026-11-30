import type { PresetId } from '../data/presets'
import {
  MANDATORY_FIELDS,
  type CaptureResult,
  type CaptureSource,
  type ConsentMethod,
  type ConsentState,
  type DraftField,
  type PactContract,
  type PactDraft,
  type ParseOutcome,
  type ExtractionTier,
  type PactInsights,
  type ParserEngine,
  type Party,
  type SealedPact,
} from '../types/pact'

export type Status = 'IDLE' | 'LISTENING' | 'PARSING' | 'REVIEW_AND_READBACK' | 'CONFIRMED'

export type NoticeTone = 'error' | 'warning' | 'info'

export interface Notice {
  tone: NoticeTone
  title: string
  body: string
}

export type MachineState =
  | { status: 'IDLE' }
  | { status: 'LISTENING'; source: CaptureSource; presetId: PresetId | null; startedAt: number }
  | { status: 'PARSING'; capture: CaptureResult }
  | {
      status: 'REVIEW_AND_READBACK'
      capture: CaptureResult
      draft: PactDraft
      engine: ParserEngine
      tier: ExtractionTier
      insights: PactInsights
      consent: ConsentState
    }
  | { status: 'CONFIRMED'; pact: SealedPact; fresh: boolean }

export interface AppMachine {
  state: MachineState
  demoMode: boolean
  notice: Notice | null
}

export type FieldEdit = { [K in DraftField]: { field: K; value: PactDraft[K] } }[DraftField]

export type MicFailure = 'denied' | 'unsupported' | 'error'

export type MachineEvent =
  | { type: 'START'; source: CaptureSource; presetId: PresetId | null; at: number }
  | { type: 'MIC_UNAVAILABLE'; reason: MicFailure }
  | { type: 'FINISH'; capture: CaptureResult }
  | { type: 'PARSED'; outcome: ParseOutcome }
  | { type: 'EDIT'; edit: FieldEdit }
  | { type: 'CONSENT'; party: Party; method: ConsentMethod; at: string }
  | { type: 'REVOKE'; party: Party }
  | { type: 'SEALED'; pact: SealedPact }
  | { type: 'OPEN_PACT'; pact: SealedPact }
  | { type: 'CANCEL' }
  | { type: 'RESET' }
  | { type: 'SET_DEMO_MODE'; on: boolean }
  | { type: 'NOTIFY'; notice: Notice }
  | { type: 'DISMISS_NOTICE' }

type EventType = MachineEvent['type']

const GLOBAL_EVENTS: readonly EventType[] = ['RESET', 'NOTIFY', 'DISMISS_NOTICE', 'SET_DEMO_MODE']

/** Explicit transition table: which events each state accepts. */
export const TRANSITIONS: Record<Status, readonly EventType[]> = {
  IDLE: ['START', 'MIC_UNAVAILABLE', 'OPEN_PACT'],
  LISTENING: ['FINISH', 'MIC_UNAVAILABLE', 'CANCEL'],
  PARSING: ['PARSED', 'CANCEL'],
  REVIEW_AND_READBACK: ['EDIT', 'CONSENT', 'REVOKE', 'SEALED', 'CANCEL'],
  CONFIRMED: [],
}

export function canTransition(status: Status, type: EventType): boolean {
  return GLOBAL_EVENTS.includes(type) || TRANSITIONS[status].includes(type)
}

export const initialMachine: AppMachine = { state: { status: 'IDLE' }, demoMode: false, notice: null }

const EMPTY_CONSENT: ConsentState = { worker: null, employer: null }

export function isFieldMissing(draft: PactDraft, field: DraftField): boolean {
  const value = draft[field]
  if (Array.isArray(value)) return false
  if (typeof value === 'string') return value.trim() === ''
  return value === null
}

export function missingMandatory(draft: PactDraft): DraftField[] {
  return MANDATORY_FIELDS.filter((field) => isFieldMissing(draft, field))
}

export const PENDING_TERM = 'Aapasi sehmati baaki'

/** Builds the strict contract; returns null while any mandatory term is pending. */
export function finalizeContract(draft: PactDraft): PactContract | null {
  if (missingMandatory(draft).length > 0) return null
  if (draft.trade === null || draft.rate_amount === null || draft.rate_unit === null || draft.duration === null) return null
  return {
    worker_name: draft.worker_name?.trim() || null,
    employer_name: draft.employer_name?.trim() || null,
    trade: draft.trade.trim(),
    rate_amount: draft.rate_amount,
    rate_unit: draft.rate_unit,
    duration: draft.duration.trim(),
    perks: draft.perks.map((p) => p.trim()).filter(Boolean),
    settlement_day: draft.settlement_day?.trim() || PENDING_TERM,
    raw_transcript: draft.raw_transcript,
  }
}

export function bothConsented(consent: ConsentState): boolean {
  return consent.worker !== null && consent.employer !== null
}

const MIC_NOTICES: Record<MicFailure, Notice> = {
  denied: {
    tone: 'warning',
    title: 'Mic ki anumati nahi mili / Microphone blocked',
    body: 'Demo Preset Mode chalu hai — neeche se ek namoona baatcheet chunein. Demo mode is on: pick a sample conversation below.',
  },
  unsupported: {
    tone: 'warning',
    title: 'Mic ya awaaz-pehchaan uplabdh nahi / Mic or speech recognition unavailable',
    body: 'Chrome ya Safari use karein. Tab tak Demo Preset Mode chalu hai. Use Chrome or Safari; demo mode is on meanwhile.',
  },
  error: {
    tone: 'error',
    title: 'Mic shuru nahi hua / Microphone failed to start',
    body: 'Demo Preset Mode chalu kar diya gaya hai. Demo mode has been switched on.',
  },
}

function transition(machine: AppMachine, event: MachineEvent): AppMachine {
  const { state } = machine
  switch (event.type) {
    case 'RESET':
      return { ...machine, state: { status: 'IDLE' } }
    case 'NOTIFY':
      return { ...machine, notice: event.notice }
    case 'DISMISS_NOTICE':
      return { ...machine, notice: null }
    case 'SET_DEMO_MODE':
      return { ...machine, demoMode: event.on, notice: event.on ? machine.notice : null }
    case 'START':
      return {
        ...machine,
        notice: null,
        state: { status: 'LISTENING', source: event.source, presetId: event.presetId, startedAt: event.at },
      }
    case 'MIC_UNAVAILABLE':
      return { state: { status: 'IDLE' }, demoMode: true, notice: MIC_NOTICES[event.reason] }
    case 'FINISH':
      return { ...machine, state: { status: 'PARSING', capture: event.capture } }
    case 'PARSED': {
      if (state.status !== 'PARSING') return machine
      const notice: Notice | null = event.outcome.warning
        ? { tone: 'warning', title: 'AI extraction / AI nikaalna', body: event.outcome.warning }
        : machine.notice
      return {
        ...machine,
        notice,
        state: {
          status: 'REVIEW_AND_READBACK',
          capture: state.capture,
          draft: event.outcome.draft,
          engine: event.outcome.engine,
          tier: event.outcome.tier,
          insights: event.outcome.insights,
          consent: EMPTY_CONSENT,
        },
      }
    }
    case 'EDIT': {
      if (state.status !== 'REVIEW_AND_READBACK') return machine
      const draft = { ...state.draft, [event.edit.field]: event.edit.value } as PactDraft
      return { ...machine, state: { ...state, draft, consent: EMPTY_CONSENT } }
    }
    case 'CONSENT': {
      if (state.status !== 'REVIEW_AND_READBACK' || missingMandatory(state.draft).length > 0) return machine
      if (state.consent[event.party]) return machine
      const record = { method: event.method, at: event.at }
      return { ...machine, state: { ...state, consent: { ...state.consent, [event.party]: record } } }
    }
    case 'REVOKE': {
      if (state.status !== 'REVIEW_AND_READBACK') return machine
      return { ...machine, state: { ...state, consent: { ...state.consent, [event.party]: null } } }
    }
    case 'SEALED': {
      if (state.status !== 'REVIEW_AND_READBACK' || !bothConsented(state.consent)) return machine
      return { ...machine, notice: null, state: { status: 'CONFIRMED', pact: event.pact, fresh: true } }
    }
    case 'OPEN_PACT':
      return { ...machine, notice: null, state: { status: 'CONFIRMED', pact: event.pact, fresh: false } }
    case 'CANCEL':
      return { ...machine, state: { status: 'IDLE' } }
  }
}

export function pactReducer(machine: AppMachine, event: MachineEvent): AppMachine {
  if (!canTransition(machine.state.status, event.type)) return machine
  return transition(machine, event)
}
