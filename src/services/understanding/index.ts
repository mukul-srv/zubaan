import { hasNativeAI, OnDeviceAI } from '../../platform/onDeviceAI'
import { CRITICAL_FIELDS, type AppSettings, type CriticalEvidence, type PactDraft, type ParseOutcome, type ParserEngine } from '../../types/pact'
import { ambiguousTerms, parseHeuristic } from '../parser/heuristic'
import { coerceDraft, coerceInsights, EMPTY_INSIGHTS, mergeDrafts } from '../parser/validate'
import { chromeEngine, cloudEngine, nativeEngine, type EngineStatus, type UnderstandingEngine } from './engines'
import { extractJsonObject } from './json'

export { resolveApiKey } from './engines'

/** Phone's own AI first (Apple Intelligence / Gemini Nano), then desktop Chrome's built-in AI, then cloud if a key is set. */
function defaultEngineChain(settings: AppSettings): UnderstandingEngine[] {
  const chain: UnderstandingEngine[] = [nativeEngine, chromeEngine]
  if (settings.llmProvider !== 'none') chain.push(cloudEngine(settings.llmProvider))
  return chain
}

function withTimeout(ms: number): { signal: AbortSignal; clear: () => void } {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  return { signal: controller.signal, clear: () => clearTimeout(timer) }
}

/** One engine attempt, or the move from a failed engine to the next one (or to the rules parser, `to: 'heuristic'`). */
export type EngineTrace =
  | { type: 'attempt'; engine: ParserEngine; attempt: number; ok: boolean; ms: number; error?: string }
  | { type: 'fallback'; from: ParserEngine; to: ParserEngine }

const MAX_ATTEMPTS = 2

/** Model-only terms are suggestions, not independent evidence of what was agreed. */
export function criticalEvidence(rules: PactDraft, model?: PactDraft): CriticalEvidence {
  const evidence: CriticalEvidence = {}
  const ambiguous = ambiguousTerms(rules.raw_transcript)
  for (const field of CRITICAL_FIELDS) {
    const suggested = model?.[field] ?? null
    const local = rules[field]
    const differs = suggested !== null && suggested !== local
    const role = field === 'worker_name' || field === 'employer_name'
    evidence[field] = {
      source: suggested === null ? 'rules' : 'model',
      pending: differs || role || ambiguous[field] ||
        (field === 'rate_amount' && typeof local === 'number' && (rules.rate_unit === null || local > 1000000 ||
          (rules.rate_unit === 'per_day' && local > 5000) || (rules.rate_unit === 'per_month' && local > 150000))),
      ...(differs && local !== null ? { alternative: local } : {}),
    }
  }
  return evidence
}

/**
 * Understands a conversation: the first available language model reads it and its answer is grounded
 * against the transcript; if no model is available (or all fail) the deterministic rules are used
 * and the result is flagged as "basic" so people check every term.
 * A failed or unreadable answer is retried once, within the engine's own time limit; a timeout is not retried.
 */
export async function understandTranscript(
  transcript: string,
  settings: AppSettings,
  engines: UnderstandingEngine[] = defaultEngineChain(settings),
  onTrace: (event: EngineTrace) => void = () => {},
): Promise<ParseOutcome> {
  const heuristic = parseHeuristic(transcript, settings.language)
  const basic = (warning: string | null): ParseOutcome => ({
    draft: heuristic,
    evidence: criticalEvidence(heuristic),
    engine: 'heuristic',
    tier: 'basic',
    insights: EMPTY_INSIGHTS,
    warning,
  })
  if (settings.understandingMode === 'basic' || !transcript.trim()) return basic(null)

  let failure: string | null = null
  let failedEngine: ParserEngine | null = null
  for (const engine of engines) {
    const status = await engine.status(settings)
    if (status.status !== 'available') continue
    if (failedEngine) onTrace({ type: 'fallback', from: failedEngine, to: status.engine })
    const started = Date.now()
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const attemptStart = Date.now()
      const { signal, clear } = withTimeout(Math.max(1, engine.timeoutMs - (attemptStart - started)))
      let timedOut = false
      try {
        const text = await engine.interpret({ transcript, language: settings.language, settings, signal })
        const raw = extractJsonObject(text)
        const model = coerceDraft(raw, transcript)
        const outcome: ParseOutcome = {
          draft: mergeDrafts(model, heuristic),
          evidence: criticalEvidence(heuristic, model),
          engine: status.engine,
          tier: 'ai',
          insights: coerceInsights(raw, transcript),
          warning: null,
        }
        onTrace({ type: 'attempt', engine: status.engine, attempt, ok: true, ms: Date.now() - attemptStart })
        return outcome
      } catch (error) {
        timedOut = signal.aborted
        const reason = timedOut ? 'timed out' : error instanceof SyntaxError ? 'gave an unreadable answer' : 'failed'
        failure = `${status.engine} ${reason}`
        onTrace({ type: 'attempt', engine: status.engine, attempt, ok: false, ms: Date.now() - attemptStart, error: reason })
      } finally {
        clear()
      }
      if (timedOut || Date.now() - started >= engine.timeoutMs / 2) break
    }
    failedEngine = status.engine
  }
  if (failedEngine) onTrace({ type: 'fallback', from: failedEngine, to: 'heuristic' })
  return basic(failure ? `AI samajh nahi paaya (${failure}) — basic extraction used. Har shart dhyan se jaanchein.` : null)
}

/** Status of every engine in the chain, for the settings screen. */
export async function engineStatuses(settings: AppSettings): Promise<EngineStatus[]> {
  return Promise.all(defaultEngineChain(settings).map((engine) => engine.status(settings)))
}

/** Starts the on-device model download where the OS supports it (Gemini Nano via AICore). */
export async function downloadOnDeviceModel(): Promise<EngineStatus> {
  if (!hasNativeAI()) return { engine: 'heuristic', status: 'unavailable', reason: 'not-native' }
  const result = await OnDeviceAI.download()
  return { engine: result.engine === 'none' ? 'heuristic' : result.engine, status: result.status, reason: result.reason }
}
