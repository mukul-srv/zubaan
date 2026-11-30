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
  settlement_day: string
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

export type ConsentMethod = 'tap' | 'voice'

export interface ConsentRecord {
  method: ConsentMethod
  at: string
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
  fingerprint: string
}

export interface CaptureResult {
  transcript: string
  source: CaptureSource
  recordingId: string | null
  peaks: number[]
  durationMs: number
}

export interface ParseOutcome {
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
}
