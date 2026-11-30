import type { AppSettings, LlmProvider, ParseOutcome } from '../../types/pact'
import { parseHeuristic } from './heuristic'
import { extractWithLlm } from './llm'
import { coerceDraft, mergeDrafts } from './validate'

const LLM_TIMEOUT_MS = 15000

export function resolveApiKey(settings: AppSettings, provider: LlmProvider): string {
  if (provider === 'groq') return settings.groqApiKey.trim() || (import.meta.env.VITE_GROQ_API_KEY ?? '').trim()
  if (provider === 'openai') return settings.openaiApiKey.trim() || (import.meta.env.VITE_OPENAI_API_KEY ?? '').trim()
  return ''
}

export async function parseTranscript(transcript: string, settings: AppSettings): Promise<ParseOutcome> {
  const heuristic = parseHeuristic(transcript, settings.language)
  const provider = settings.llmProvider
  if (provider === 'none' || !transcript.trim()) return { draft: heuristic, engine: 'heuristic', warning: null }

  const apiKey = resolveApiKey(settings, provider)
  if (!apiKey) {
    return { draft: heuristic, engine: 'heuristic', warning: 'API key not set — offline parser used.' }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS)
  try {
    const raw = await extractWithLlm(provider, apiKey, transcript, settings.language, controller.signal)
    const draft = mergeDrafts(coerceDraft(raw, transcript), heuristic)
    return { draft, engine: provider, warning: null }
  } catch (error) {
    const reason = error instanceof Error && error.name === 'AbortError' ? 'timed out' : 'failed'
    return { draft: heuristic, engine: 'heuristic', warning: `Live AI extraction ${reason} — offline parser used.` }
  } finally {
    clearTimeout(timer)
  }
}

export { parseHeuristic }
