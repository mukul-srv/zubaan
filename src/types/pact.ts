export type Language =
  | 'hinglish'
  | 'hindi'
  | 'english'
  | 'bengali'
  | 'marathi'
  | 'gujarati'
  | 'punjabi'
  | 'tamil'
  | 'telugu'
  | 'kannada'
  | 'malayalam'
  | 'odia'
  | 'urdu'
  | 'assamese'

export type RateUnit = 'per_day' | 'per_month' | 'fixed_job'

export type CaptureSource = 'mic' | 'demo'

/** Which engine understood the conversation. On-device engines run entirely on the user's phone or computer. */
export type ParserEngine = 'apple-intelligence' | 'gemini-nano' | 'chrome-ai' | 'groq' | 'openai' | 'heuristic'

/** "ai" = a language model read the conversation; "basic" = deterministic rules only, terms need closer checking. */
export type ExtractionTier = 'ai' | 'basic'

/** What a language model understood beyond the contract fields. */
export interface PactInsights {
  summary: string | null
  conditions: string[]
  unclear: string[]
}

export type Party = 'worker' | 'employer'

/** The strict contract schema produced once all mandatory terms are agreed. */
export interface PactContract {
  worker_name: string | null
  employer_name: string | null
  trade: string
  rate_amount: number
  rate_unit: RateUnit
  duration: string
  perks: string[]
  /** null = both chose to decide the payment day later. Older pacts may hold the text "Aapasi sehmati baaki". */
  settlement_day: string | null
  raw_transcript: string
}

/**
 * Extraction output before human review. Any term not heard in the
 * conversation stays null — the parser never invents values.
 */
export interface PactDraft {
  worker_name: string | null
  employer_name: string | null
  trade: string | null
  rate_amount: number | null
  rate_unit: RateUnit | null
  duration: string | null
  perks: string[]
  settlement_day: string | null
  raw_transcript: string
}

export type DraftField = Exclude<keyof PactDraft, 'raw_transcript'>

/** Terms without which a pact cannot be sealed. */
export const MANDATORY_FIELDS: readonly DraftField[] = ['trade', 'rate_amount', 'rate_unit', 'duration']

type ConsentMethod = 'tap' | 'voice'

/** Outcome of comparing a spoken reply with the voice that party enrolled at the start. */
type VoiceMatchStatus = 'match' | 'mismatch' | 'too-short' | 'unavailable'

/** Proof that a party said yes in their own voice: the clip, what was heard, and how well the voice matched. */
export interface VoiceEvidence {
  clipId: string | null
  clipDigest: string | null
  heard: string
  match: VoiceMatchStatus
  /** Similarity to this party's enrolled voice, in [-1, 1]; null when no audio was available. */
  score: number | null
  /** Similarity to the other party's enrolled voice. */
  otherScore: number | null
  /** The voice matched but the words were unclear, so the party confirmed their yes with a button. */
  tapConfirmed?: boolean
}

export interface ConsentRecord {
  method: ConsentMethod
  at: string
  voice?: VoiceEvidence
}

/** One party agreeing, in their own voice, to be recorded. Doubles as their voice enrolment. */
export interface PartyEnrolment {
  name: string | null
  heard: string
  at: string
  clipId: string | null
  clipDigest: string | null
}

export interface RecordingConsent {
  worker: PartyEnrolment
  employer: PartyEnrolment
  /** Whether the full conversation audio is kept as proof. */
  keepAudio: boolean
  /** false = the two enrolment voices sounded alike and people chose to continue; null = could not be checked. */
  voicesDistinct: boolean | null
  /** Each party's own language for their prompts, readback and copy. */
  languages?: { worker: Language; employer: Language }
}

/** ECDSA P-256 signature of a receipt fingerprint by the phone that sealed it. */
export interface ReceiptSignature {
  alg: 'ES256'
  /** Short, human-comparable id of the signing phone's public key, e.g. "3F9A-12C4". */
  keyId: string
  publicKey: JsonWebKey
  /** base64url of the raw (r||s) signature over the fingerprint hex string. */
  value: string
}

type HistoryKind = 'edit' | 'refused' | 'mismatch' | 'undo' | 'chosen'

/** Things that happened before sealing that matter in a dispute (refusals, hand edits, wrong voices, undo). */
export interface HistoryEntry {
  kind: HistoryKind
  at: string
  party?: Party
  field?: DraftField
  from?: string
  to?: string
}

export interface ConsentState {
  worker: ConsentRecord | null
  employer: ConsentRecord | null
}

export interface SealedPact {
  id: string
  contract: PactContract
  language: Language
  createdAt: string
  consent: { worker: ConsentRecord; employer: ConsentRecord }
  source: CaptureSource
  parserEngine: ParserEngine
  recordingId: string | null
  audioDigest: string | null
  peaks: number[]
  insights?: PactInsights
  recordingConsent?: RecordingConsent
  /** Id of the earlier agreement this one replaces (renewal / change of terms). */
  replaces?: string | null
  /** What happened before sealing (sealed with the agreement). */
  history?: HistoryEntry[]
  fingerprint: string
  /** The sealing phone's signature over the fingerprint (absent on older or key-less devices). */
  signature?: ReceiptSignature
}

export interface CaptureResult {
  transcript: string
  source: CaptureSource
  recordingId: string | null
  peaks: number[]
  durationMs: number
}

export const CRITICAL_FIELDS = ['rate_amount', 'rate_unit', 'worker_name', 'employer_name', 'settlement_day'] as const
export type CriticalField = (typeof CRITICAL_FIELDS)[number]
export type CriticalEvidence = Partial<Record<CriticalField, {
  source: 'rules' | 'model' | 'enrolment' | 'renewal' | 'manual' | 'choice' | 'later' | 'legacy'
  pending: boolean
  alternative?: string | number
}>>

export interface ParseOutcome {
  evidence?: CriticalEvidence
  draft: PactDraft
  engine: ParserEngine
  tier: ExtractionTier
  insights: PactInsights
  warning: string | null
}

export type LlmProvider = 'none' | 'groq' | 'openai'

/** auto = phone's own AI first, then cloud (if a key is set), then basic rules. */
export type UnderstandingMode = 'auto' | 'basic'

export interface AppSettings {
  language: Language
  understandingMode: UnderstandingMode
  llmProvider: LlmProvider
  groqApiKey: string
  openaiApiKey: string
  speechRate: number
  /** Show the English line under every label. */
  showEnglish: boolean
  /** Speak instructions and status changes aloud. */
  voicePrompts: boolean
  /** Hide wage amounts in lists (shared phones). */
  hideAmounts: boolean
  /** SHA-256 of the app-lock PIN, or null when no lock is set. */
  pinHash: string | null
  /** First-run welcome finished. */
  onboarded: boolean
  /** Double every wait (voice turns, silence, undo window) for people who need more time. */
  moreTime: boolean
  /** Speak with a natural Indian voice from the hosted service (sends the spoken sentence over the internet). */
  naturalVoice: boolean
}

/** What a hisaab (ledger) entry records. */
type LedgerKind = 'work' | 'payment' | 'void'

/** Advance = paid before the work it covers; wage = pay for work done. Both reduce what is owed. */
export type PaymentKind = 'advance' | 'wage'

type LedgerSource = 'voice' | 'tap' | 'sample'

/** Who confirmed an entry. Each entry is confirmed by the party it counts against. */
export interface LedgerConfirmation {
  party: Party
  method: ConsentMethod
  /** Voice compared with that party's enrolment at the start of the agreement. */
  match: VoiceMatchStatus
  score: number | null
  heard: string
  /** The spoken "haan", kept on this phone as proof (deleted with the agreement). */
  clipId: string | null
  clipDigest: string | null
}

/**
 * One append-only row of an agreement's hisaab. Rows are never edited or removed: a mistake is fixed by a
 * `void` row pointing at it. Each row stores the previous row's hash (the first row stores the agreement's
 * fingerprint), so changing or dropping any row breaks the chain from that point on.
 */
export interface LedgerEntry {
  id: string
  pactId: string
  seq: number
  kind: LedgerKind
  /** When the row was written (ISO). */
  at: string
  /** The day the row is about (YYYY-MM-DD, local). */
  day: string
  /** work: days (per_day), months (per_month) or share of the job (fixed_job, 1 = done). */
  units?: number
  /** payment: rupees. */
  amount?: number
  paymentKind?: PaymentKind
  /** void: id of the row being cancelled. */
  voids?: string
  note?: string
  source: LedgerSource
  confirmedBy: LedgerConfirmation | null
  prevHash: string
  hash: string
  signature?: ReceiptSignature
}
