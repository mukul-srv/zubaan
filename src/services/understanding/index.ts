import { hasNativeAI, OnDeviceAI } from '../../platform/onDeviceAI'
import type { AppSettings, ParseOutcome } from '../../types/pact'
import { parseHeuristic } from '../parser/heuristic'
import { coerceDraft, coerceInsights, EMPTY_INSIGHTS, mergeDrafts } from '../parser/validate'
import { chromeEngine, cloudEngine, nativeEngine, type EngineStatus, type UnderstandingEngine } from './engines'
import { extractJsonObject } from './json'

export { resolveApiKey } from './engines'

/** Phone's own AI first (Apple Intelligence / Gemini Nano), then desktop Chrome's built-in AI, then cloud if a key is set. */
export function defaultEngineChain(settings: AppSettings): UnderstandingEngine[] {
  const chain: UnderstandingEngine[] = [nativeEngine, chromeEngine]
  if (settings.llmProvider !== 'none') chain.push(cloudEngine(settings.llmProvider))
  return chain
}

function withTimeout(ms: number): { signal: AbortSignal; clear: () => void } {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), ms)
  return { signal: controller.signal, clear: () => clearTimeout(timer) }
}

/**
 * Understands a conversation: the first available language model reads it and its answer is grounded
 * against the transcript; if no model is available (or all fail) the deterministic rules are used
 * and the result is flagged as "basic" so people check every term.
 */
export async function understandTranscript(
  transcript: string,
  settings: AppSettings,
  engines: UnderstandingEngine[] = defaultEngineChain(settings),
): Promise<ParseOutcome> {
  const heuristic = parseHeuristic(transcript, settings.language)
  const basic = (warning: string | null): ParseOutcome => ({
    draft: heuristic,
    engine: 'heuristic',
    tier: 'basic',
    insights: EMPTY_INSIGHTS,
    warning,
  })
  if (settings.understandingMode === 'basic' || !transcript.trim()) return basic(null)

  let failure: string | null = null
  for (const engine of engines) {
    const status = await engine.status(settings)
    if (status.status !== 'available') continue
    const { signal, clear } = withTimeout(engine.timeoutMs)
    try {
      const text = await engine.interpret({ transcript, language: settings.language, settings, signal })
      const raw = extractJsonObject(text)
      return {
        draft: mergeDrafts(coerceDraft(raw, transcript), heuristic),
        engine: status.engine,
        tier: 'ai',
        insights: coerceInsights(raw, transcript),
        warning: null,
      }
    } catch (error) {
      const reason = signal.aborted ? 'timed out' : error instanceof SyntaxError ? 'gave an unreadable answer' : 'failed'
      failure = `${status.engine} ${reason}`
    } finally {
      clear()
    }
  }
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
