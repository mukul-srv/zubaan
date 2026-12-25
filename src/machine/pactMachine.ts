import type { PresetId } from '../data/presets'
import { localize } from '../i18n/languages'
import { DURATION_LABELS } from '../services/parser/dictionaries'
import { findAmountConflict, type AmountOption } from '../services/parser/heuristic'
import type { VoiceSignature } from '../services/voice/signature'
import {
  CRITICAL_FIELDS,
  type CriticalEvidence,
  type CriticalField,
  MANDATORY_FIELDS,
  type CaptureResult,
  type CaptureSource,
  type ConsentRecord,
  type ConsentState,
  type DraftField,
  type ExtractionTier,
  type HistoryEntry,
  type Language,
  type PactContract,
  type PactDraft,
  type PactInsights,
  type ParseOutcome,
  type ParserEngine,
  type Party,
  type RecordingConsent,
  type SealedPact,
} from '../types/pact'

/**
 * IDLE → ENROLL (both parties agree to recording, in their own voice) → LISTENING → PARSING
 * → CHECK (hear and fix the terms) → AGREE (each party says yes in their own voice)
 * → SEALING (short undo window) → CONFIRMED. Practice runs skip ENROLL and are never saved.
 */
export type Status = 'IDLE' | 'ENROLL' | 'LISTENING' | 'PARSING' | 'CHECK' | 'AGREE' | 'SEALING' | 'CONFIRMED'

type NoticeTone = 'error' | 'warning' | 'info'

export interface Notice {
  tone: NoticeTone
  title: string
  body: string
  /** Copy keys (src/i18n/ui.ts); when set, the banner shows them in the current language instead of title/body. */
  titleKey?: string
  bodyKey?: string
}

/** Voices enrolled at the start; null on devices that cannot capture raw audio next to speech recognition. */
export interface EnrolledVoices {
  worker: VoiceSignature | null
  employer: VoiceSignature | null
}

/** Everything a session carries once both people have agreed to be recorded. */
interface SessionBase {
  source: CaptureSource
  presetId: PresetId | null
  /** Agreement being renewed / changed, if any. */
  renewOf: SealedPact | null
  recordingConsent: RecordingConsent | null
  voices: EnrolledVoices
}

export interface ReviewData extends SessionBase {
  evidence?: CriticalEvidence
  capture: CaptureResult
  draft: PactDraft
  engine: ParserEngine
  tier: ExtractionTier
  insights: PactInsights
  /** Both people chose to decide the payment day later. */
  settlementLater: boolean
  /** Different amounts were each agreed (or none was): people must pick one before agreeing. null once resolved. */
  amountConflict: AmountOption[] | null
  /** Refusals, hand edits, wrong voices and undo — sealed with the agreement for disputes. */
  history: HistoryEntry[]
}

export type MachineState =
  | { status: 'IDLE' }
  | ({ status: 'ENROLL'; startedAt: number } & SessionBase)
  | ({ status: 'LISTENING'; startedAt: number } & SessionBase)
  | ({ status: 'PARSING'; capture: CaptureResult } & SessionBase)
  | ({ status: 'CHECK' } & ReviewData)
  | ({ status: 'AGREE'; consent: ConsentState } & ReviewData)
  | ({ status: 'SEALING'; consent: { worker: ConsentRecord; employer: ConsentRecord }; sealAt: number; saving?: boolean } & ReviewData)
  | { status: 'CONFIRMED'; pact: SealedPact; fresh: boolean; practice: boolean }

export interface AppMachine {
  state: MachineState
  demoMode: boolean
  notice: Notice | null
}

export type FieldEdit = { [K in DraftField]: { field: K; value: PactDraft[K] } }[DraftField]

export type MicFailure = 'denied' | 'unsupported' | 'error'

/** How long the "Wait, undo" window stays open before an agreement is saved (doubled with "more time"). */
export const SEAL_UNDO_MS = 8000

export type MachineEvent =
  | { type: 'START'; source: CaptureSource; presetId: PresetId | null; at: number; renewOf?: SealedPact | null }
  | { type: 'ENROLLED'; recordingConsent: RecordingConsent; voices: EnrolledVoices; at: number }
  | { type: 'MIC_UNAVAILABLE'; reason: MicFailure }
  | { type: 'FINISH'; capture: CaptureResult }
  | { type: 'RELISTEN'; at: number }
  | { type: 'PARSED'; outcome: ParseOutcome }
  | { type: 'EDIT'; edit: FieldEdit; language?: Language }
  | { type: 'SETTLEMENT_LATER'; on: boolean }
  | { type: 'CHOOSE_AMOUNT'; value: number }
  | { type: 'PROCEED' }
  | { type: 'BACK_TO_CHECK' }
  | { type: 'CONSENT'; party: Party; record: ConsentRecord; at: number; undoMs?: number }
  | { type: 'LOG'; entry: HistoryEntry }
  | { type: 'REVOKE'; party: Party }
  | { type: 'UNDO_SEAL' }
  | { type: 'SAVE_START' }
  | { type: 'SEALED'; pact: SealedPact }
  | { type: 'SEAL_FAILED'; notice: Notice }
  | { type: 'OPEN_PACT'; pact: SealedPact }
  | { type: 'RESTORE'; state: MachineState }
  | { type: 'CANCEL' }
  | { type: 'RESET' }
  | { type: 'SET_DEMO_MODE'; on: boolean }
  | { type: 'NOTIFY'; notice: Notice }
  | { type: 'DISMISS_NOTICE' }

type EventType = MachineEvent['type']

const GLOBAL_EVENTS: readonly EventType[] = ['RESET', 'NOTIFY', 'DISMISS_NOTICE', 'SET_DEMO_MODE']

/** Explicit transition table: which events each state accepts. */
const TRANSITIONS: Record<Status, readonly EventType[]> = {
  IDLE: ['START', 'MIC_UNAVAILABLE', 'OPEN_PACT', 'RESTORE'],
  ENROLL: ['ENROLLED', 'MIC_UNAVAILABLE', 'CANCEL'],
  LISTENING: ['FINISH', 'MIC_UNAVAILABLE', 'CANCEL'],
  PARSING: ['PARSED', 'RELISTEN', 'CANCEL'],
  CHECK: ['EDIT', 'SETTLEMENT_LATER', 'CHOOSE_AMOUNT', 'PROCEED', 'CANCEL'],
  AGREE: ['CONSENT', 'REVOKE', 'BACK_TO_CHECK', 'LOG', 'CANCEL'],
  SEALING: ['UNDO_SEAL', 'SAVE_START', 'SEALED', 'SEAL_FAILED'],
  CONFIRMED: ['OPEN_PACT', 'START'],
}

export function canTransition(status: Status, type: EventType): boolean {
  return GLOBAL_EVENTS.includes(type) || TRANSITIONS[status].includes(type)
}

export const initialMachine: AppMachine = { state: { status: 'IDLE' }, demoMode: false, notice: null }

const EMPTY_CONSENT: ConsentState = { worker: null, employer: null }
const NO_VOICES: EnrolledVoices = { worker: null, employer: null }

export function isFieldMissing(draft: PactDraft, field: DraftField): boolean {
  const value = draft[field]
  if (field === 'rate_amount') return typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0
  if (field === 'rate_unit') return value !== 'per_day' && value !== 'per_month' && value !== 'fixed_job'
  if (value === undefined) return true
  if (Array.isArray(value)) return false
  if (typeof value === 'string') return value.trim() === ''
  return value === null
}

export function missingMandatory(draft: PactDraft): DraftField[] {
  return MANDATORY_FIELDS.filter((field) => isFieldMissing(draft, field))
}

/** Shown for pacts sealed before "decide later" existed; kept so old receipts still render. */
export const PENDING_TERM = 'Aapasi sehmati baaki'

/** Payment day must be spoken, typed, or explicitly left for later before anyone can agree. */
export function settlementDecided(draft: PactDraft, settlementLater: boolean): boolean {
  return settlementLater || !isFieldMissing(draft, 'settlement_day')
}

export function readyToAgree(draft: PactDraft, settlementLater: boolean, amountConflict: AmountOption[] | null = null): boolean {
  return missingMandatory(draft).length === 0 && settlementDecided(draft, settlementLater) && !amountConflict
}

export function unresolved(review: ReviewData): CriticalField[] {
  const { draft, evidence } = review
  const sameName = draft.worker_name?.trim().toLowerCase() === draft.employer_name?.trim().toLowerCase() && !!draft.worker_name
  return CRITICAL_FIELDS.filter((field) => {
    if (field === 'settlement_day' && review.settlementLater && draft.settlement_day === null) return false
    if (field === 'rate_amount' && review.amountConflict) return true
    if (field === 'worker_name' || field === 'employer_name') {
      if (sameName || (review.source === 'mic' && (isFieldMissing(draft, field) || draft[field] !== enrolledName(review, field)))) return true
    } else if (review.source === 'mic') {
      // Even a confident extraction (including older saved reviews) is not a decision.
      const source = evidence?.[field]?.source
      if (source !== 'manual' && !(field === 'rate_amount' && source === 'choice')) return true
    }
    return !!evidence?.[field]?.pending
  })
}

export function reviewReady(review: ReviewData): boolean {
  return readyToAgree(review.draft, review.settlementLater, review.amountConflict) && !unresolved(review).length
}

function reviewEvidence(outcome: ParseOutcome, base: SessionBase, draft: PactDraft): CriticalEvidence {
  const evidence: CriticalEvidence = {}
  for (const field of CRITICAL_FIELDS) {
    const original = outcome.draft[field]
    const enrolled = field === 'worker_name' || field === 'employer_name' ? enrolledName(base, field) : null
    const parsed = outcome.evidence?.[field]
    if (enrolled) {
      const differs = typeof original === 'string' && original.trim().toLowerCase() !== enrolled.trim().toLowerCase()
      evidence[field] = { source: 'enrolment', pending: differs || parsed?.alternative !== undefined, ...(differs ? { alternative: original } : {}) }
    } else if (base.source === 'demo' && (field === 'worker_name' || field === 'employer_name') && parsed?.source === 'rules') {
      // Practice scripts don't enrol speakers or produce a real agreement.
      evidence[field] = { ...parsed, pending: false }
    } else if (base.renewOf && original === null && draft[field] !== null) {
      evidence[field] = { source: 'renewal', pending: true }
    } else {
      evidence[field] = parsed ?? { source: outcome.tier === 'basic' ? 'rules' : 'model', pending: outcome.tier === 'ai' }
    }
    if (outcome.insights.unclear.length) evidence[field] = { ...evidence[field], pending: true }
  }
  return evidence
}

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
    settlement_day: draft.settlement_day?.trim() || null,
    raw_transcript: draft.raw_transcript,
  }
}

function bothConsented(consent: ConsentState): consent is { worker: ConsentRecord; employer: ConsentRecord } {
  return consent.worker !== null && consent.employer !== null
}

/** Whose turn it is to say yes: the worker first, then the employer. */
export function nextParty(consent: ConsentState): Party | null {
  return !consent.worker ? 'worker' : !consent.employer ? 'employer' : null
}

/** Renewal: terms spoken in the new conversation win; anything not mentioned is carried over from the old agreement. */
export function mergeRenewal(parsed: PactDraft, old: PactContract): PactDraft {
  const pick = <T>(value: T | null, fallback: T | null): T | null => (value === null || value === '' ? fallback : value)
  return {
    worker_name: pick(parsed.worker_name, old.worker_name),
    employer_name: pick(parsed.employer_name, old.employer_name),
    trade: pick(parsed.trade, old.trade),
    rate_amount: pick(parsed.rate_amount, old.rate_amount),
    rate_unit: pick(parsed.rate_unit, old.rate_unit),
    duration: pick(parsed.duration, old.duration),
    perks: parsed.perks.length ? parsed.perks : old.perks,
    settlement_day: pick(parsed.settlement_day, old.settlement_day === PENDING_TERM ? null : old.settlement_day),
    raw_transcript: parsed.raw_transcript,
  }
}

const NAME_FIELDS = ['worker_name', 'employer_name'] as const

function enrolledName(base: SessionBase, field: typeof NAME_FIELDS[number]): string | null {
  const party = field === 'worker_name' ? 'worker' : 'employer'
  return base.recordingConsent?.[party]?.name?.trim() || null
}

function withEnrolledNames(draft: PactDraft, base: SessionBase): PactDraft {
  if (base.source !== 'mic') return draft
  return { ...draft, worker_name: enrolledName(base, 'worker_name'), employer_name: enrolledName(base, 'employer_name') }
}

const MIC_NOTICES: Record<MicFailure, Notice> = {
  denied: {
    tone: 'warning',
    titleKey: 'micBlockedTitle',
    bodyKey: 'micBlockedBody',
    title: 'Microphone is blocked',
    body: 'Phone ki settings mein Zubaan ko mic ki anumati dein, phir "Mic dobara try karein" dabayein. Allow the microphone in phone settings, then tap "Try mic again".',
  },
  unsupported: {
    tone: 'warning',
    titleKey: 'micUnsupportedTitle',
    bodyKey: 'micUnsupportedBody',
    title: 'Speech recognition is not available here',
    body: 'Chrome ya Safari mein kholein. Tab tak Practice kar sakte hain. Open in Chrome or Safari; you can practise meanwhile.',
  },
  error: {
    tone: 'error',
    titleKey: 'micErrorTitle',
    bodyKey: 'micErrorBody',
    title: 'Microphone failed to start',
    body: 'Dobara koshish karein. Try again.',
  },
}

function sessionOf(state: MachineState): SessionBase | null {
  if (state.status === 'IDLE' || state.status === 'CONFIRMED') return null
  const { source, presetId, renewOf, recordingConsent, voices } = state
  return { source, presetId, renewOf, recordingConsent, voices }
}

function reviewOf(state: MachineState): ReviewData | null {
  if (state.status !== 'CHECK' && state.status !== 'AGREE' && state.status !== 'SEALING') return null
  const { capture, draft, engine, tier, insights, settlementLater, amountConflict, history } = state
  return { ...sessionOf(state)!, capture, draft, engine, tier, insights, evidence: state.evidence, settlementLater, amountConflict, history: history ?? [] }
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
    case 'START': {
      const base: SessionBase = {
        source: event.source,
        presetId: event.presetId,
        renewOf: event.renewOf ?? null,
        recordingConsent: null,
        voices: NO_VOICES,
      }
      // Practice runs are scripted, so there is nobody to enrol.
      const status = event.source === 'demo' ? 'LISTENING' : 'ENROLL'
      return { ...machine, notice: null, state: { status, startedAt: event.at, ...base } }
    }
    case 'ENROLLED': {
      if (state.status !== 'ENROLL') return machine
      return {
        ...machine,
        state: { ...state, status: 'LISTENING', startedAt: event.at, recordingConsent: event.recordingConsent, voices: event.voices },
      }
    }
    case 'MIC_UNAVAILABLE':
      return { state: { status: 'IDLE' }, demoMode: event.reason !== 'error', notice: MIC_NOTICES[event.reason] }
    case 'FINISH': {
      const base = sessionOf(state)
      if (!base) return machine
      return { ...machine, state: { status: 'PARSING', capture: event.capture, ...base } }
    }
    case 'RELISTEN': {
      if (state.status !== 'PARSING') return machine
      return { ...machine, state: { status: 'LISTENING', startedAt: event.at, ...sessionOf(state)! } }
    }
    case 'PARSED': {
      if (state.status !== 'PARSING') return machine
      const base = sessionOf(state)!
      const notice: Notice | null = event.outcome.warning
        ? { tone: 'warning', titleKey: 'aiNotice', title: 'AI warning', body: event.outcome.warning }
        : machine.notice
      const terms = base.renewOf ? mergeRenewal(event.outcome.draft, base.renewOf.contract) : event.outcome.draft
      const draft = withEnrolledNames(terms, base)
      return {
        ...machine,
        notice,
        state: {
          status: 'CHECK',
          ...base,
          capture: state.capture,
          draft,
          engine: event.outcome.engine,
          tier: event.outcome.tier,
          insights: event.outcome.insights,
          settlementLater: false,
          evidence: reviewEvidence(event.outcome, base, draft),
          amountConflict: findAmountConflict(state.capture.transcript, 'hinglish'),
          history: [],
        },
      }
    }
    case 'EDIT': {
      if (state.status !== 'CHECK') return machine
      const { field } = event.edit
      if (state.source === 'mic' && (field === 'worker_name' || field === 'employer_name')) {
        const name = enrolledName(state, field)
        if (!name || event.edit.value !== name) return machine
      }
      let value = event.edit.value
      if (event.edit.field === 'duration' && typeof value === 'string' && /^\s*\d+(\.\d+)?\s*$/.test(value)) {
        const n = Number(value)
        const kind = state.draft.rate_unit === 'per_month' ? 'month' : 'day'
        value = localize(DURATION_LABELS[kind], event.language ?? 'hinglish')(String(n), n !== 1)
      }
      const draft = { ...state.draft, [event.edit.field]: value } as PactDraft
      const show = (v: unknown) => (Array.isArray(v) ? v.join(', ') : v === null || v === undefined || v === '' ? '—' : String(v))
      const history: HistoryEntry[] = [
        ...(state.history ?? []),
        { kind: 'edit', at: new Date().toISOString(), field: event.edit.field, from: show(state.draft[event.edit.field]), to: show(value) },
      ]
      const settlementLater = event.edit.field === 'settlement_day' ? false : state.settlementLater
      // Typing the wage by hand is an explicit choice that settles a conflict.
      const amountConflict = event.edit.field === 'rate_amount' ? null : state.amountConflict
      const evidence = { ...state.evidence }
      for (const field of CRITICAL_FIELDS) {
        if (event.edit.field === field) evidence[field] = { source: 'manual', pending: isFieldMissing(draft, field) }
      }
      return { ...machine, state: { ...state, evidence, draft, settlementLater, amountConflict, history } }
    }
    case 'CHOOSE_AMOUNT': {
      if (state.status !== 'CHECK' || !state.amountConflict?.some((o) => o.value === event.value)) return machine
      const history: HistoryEntry[] = [...(state.history ?? []), { kind: 'chosen', at: new Date().toISOString(), to: String(event.value) }]
      return { ...machine, state: { ...state, draft: { ...state.draft, rate_amount: event.value }, evidence: { ...state.evidence, rate_amount: { source: 'choice', pending: false } }, amountConflict: null, history } }
    }
    case 'SETTLEMENT_LATER': {
      if (state.status !== 'CHECK') return machine
      const draft = event.on ? { ...state.draft, settlement_day: null } : state.draft
      return { ...machine, state: { ...state, draft, settlementLater: event.on, evidence: { ...state.evidence, settlement_day: { source: 'later', pending: !event.on } } } }
    }
    case 'PROCEED': {
      if (state.status !== 'CHECK' || !reviewReady(state)) return machine
      return { ...machine, state: { ...state, status: 'AGREE', consent: EMPTY_CONSENT } }
    }
    case 'BACK_TO_CHECK': {
      const review = reviewOf(state)
      if (!review) return machine
      return { ...machine, state: { status: 'CHECK', ...review } }
    }
    case 'CONSENT': {
      if (state.status !== 'AGREE' || !reviewReady(state) || nextParty(state.consent) !== event.party) return machine
      const consent = { ...state.consent, [event.party]: event.record }
      if (bothConsented(consent)) {
        return { ...machine, state: { ...reviewOf(state)!, status: 'SEALING', consent, sealAt: event.at + (event.undoMs ?? SEAL_UNDO_MS) } }
      }
      return { ...machine, state: { ...state, consent } }
    }
    case 'LOG': {
      if (state.status !== 'AGREE') return machine
      return { ...machine, state: { ...state, history: [...(state.history ?? []), event.entry] } }
    }
    case 'REVOKE': {
      if (state.status !== 'AGREE') return machine
      // Taking back the worker's yes also clears the employer's, so the order stays worker → employer.
      const consent = event.party === 'worker' ? EMPTY_CONSENT : { ...state.consent, employer: null }
      return { ...machine, state: { ...state, consent } }
    }
    case 'SAVE_START': {
      if (state.status !== 'SEALING') return machine
      return { ...machine, state: { ...state, saving: true } }
    }
    case 'UNDO_SEAL': {
      // Too late once saving has begun: the screen no longer offers undo, and a stray press is ignored.
      if (state.status !== 'SEALING' || state.saving) return machine
      return {
        ...machine,
        notice: { tone: 'info', titleKey: 'undoTitle', bodyKey: 'undoBody', title: 'Stopped', body: 'Nothing was saved. Both need to say yes again.' },
        state: {
          ...reviewOf(state)!,
          status: 'AGREE',
          consent: EMPTY_CONSENT,
          history: [...(state.history ?? []), { kind: 'undo', at: new Date().toISOString() }],
        },
      }
    }
    case 'SEAL_FAILED': {
      if (state.status !== 'SEALING') return machine
      return { ...machine, notice: event.notice, state: { ...reviewOf(state)!, status: 'AGREE', consent: EMPTY_CONSENT } }
    }
    case 'SEALED': {
      if (state.status !== 'SEALING') return machine
      return { ...machine, notice: null, state: { status: 'CONFIRMED', pact: event.pact, fresh: true, practice: state.source === 'demo' } }
    }
    case 'OPEN_PACT':
      return { ...machine, notice: null, state: { status: 'CONFIRMED', pact: event.pact, fresh: false, practice: false } }
    case 'RESTORE': {
      const review = reviewOf(event.state)
      if (!review) return { ...machine, state: event.state }
      if (CRITICAL_FIELDS.some((field) => typeof review.evidence?.[field]?.pending !== 'boolean')) {
        review.evidence = Object.fromEntries(CRITICAL_FIELDS.map((field) => [field, { source: 'legacy', pending: true }]))
        review.amountConflict = findAmountConflict(review.capture.transcript, 'hinglish')
      }
      const bound = withEnrolledNames(review.draft, review)
      for (const field of NAME_FIELDS) {
        if (bound[field] !== review.draft[field]) {
          review.evidence = { ...review.evidence, [field]: { source: 'enrolment', pending: true } }
        }
      }
      review.draft = bound
      return { ...machine, state: reviewReady(review) ? event.state : { ...review, status: 'CHECK' } }
    }
    case 'CANCEL':
      return { ...machine, state: { status: 'IDLE' } }
  }
}

export function pactReducer(machine: AppMachine, event: MachineEvent): AppMachine {
  if (!canTransition(machine.state.status, event.type)) return machine
  return transition(machine, event)
}

/** Recording ids a session owns, so a discarded session can delete its audio. */
export function sessionRecordingIds(state: MachineState): string[] {
  const ids: string[] = []
  const consent = sessionOf(state)?.recordingConsent
  if (consent) ids.push(...[consent.worker.clipId, consent.employer.clipId].filter((v): v is string => !!v))
  if (state.status === 'PARSING' || reviewOf(state)) {
    const capture = (state as { capture: CaptureResult }).capture
    if (capture.recordingId) ids.push(capture.recordingId)
  }
  if (state.status === 'AGREE' || state.status === 'SEALING') {
    for (const record of [state.consent.worker, state.consent.employer]) if (record?.voice?.clipId) ids.push(record.voice.clipId)
  }
  return ids
}

/** On resume only release clips dropped by RESTORE; sealed pacts may still own the same ids. */
export function releasableRecordingIds(state: MachineState, sealedIds: string[], resume: boolean): string[] {
  const keep = new Set(sealedIds)
  if (resume) {
    const restored = pactReducer(initialMachine, { type: 'RESTORE', state }).state
    for (const id of sessionRecordingIds(restored)) keep.add(id)
  }
  return sessionRecordingIds(state).filter((id) => !keep.has(id))
}
