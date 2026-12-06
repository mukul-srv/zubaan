import { Capacitor } from '@capacitor/core'
import { hasNativeAI, OnDeviceAI, type OnDeviceStatus } from '../../platform/onDeviceAI'
import type { AppSettings, Language, LlmProvider, ParserEngine } from '../../types/pact'
import { buildInstructions, buildUserPrompt, INTERPRETATION_SCHEMA } from './prompt'

type EngineLocation = 'on-device' | 'cloud'

export interface EngineStatus {
  engine: ParserEngine
  status: OnDeviceStatus
  reason?: string
}

interface InterpretRequest {
  transcript: string
  language: Language
  settings: AppSettings
  signal: AbortSignal
}

/** A language model that can read a conversation and return the interpretation JSON as text. */
export interface UnderstandingEngine {
  readonly location: EngineLocation
  readonly timeoutMs: number
  status: (settings: AppSettings) => Promise<EngineStatus>
  interpret: (request: InterpretRequest) => Promise<string>
}

/* ---------- Phone: Apple Intelligence (iOS) / Gemini Nano (Android) ---------- */

function platformEngine(): ParserEngine {
  return Capacitor.getPlatform() === 'ios' ? 'apple-intelligence' : 'gemini-nano'
}

export const nativeEngine: UnderstandingEngine = {
  location: 'on-device',
  timeoutMs: 60000,
  async status() {
    if (!hasNativeAI()) return { engine: 'heuristic', status: 'unavailable', reason: 'not-native' }
    try {
      const result = await OnDeviceAI.availability()
      if (result.engine === 'none') return { engine: platformEngine(), status: 'unavailable', reason: result.reason }
      return { engine: result.engine, status: result.status, reason: result.reason }
    } catch {
      return { engine: platformEngine(), status: 'unavailable', reason: 'plugin-error' }
    }
  },
  async interpret({ transcript, language, signal }) {
    const run = OnDeviceAI.generate({
      instructions: buildInstructions(language),
      prompt: buildUserPrompt(transcript, { compact: true }),
      temperature: 0.1,
      maxOutputTokens: 700,
    })
    return (await abortable(run, signal)).text
  },
}

/* ---------- Desktop Chrome: built-in Gemini Nano (Prompt API) ---------- */

interface ChromeLanguageModelSession {
  prompt: (input: string, options?: { responseConstraint?: unknown; signal?: AbortSignal }) => Promise<string>
  destroy: () => void
}

interface ChromeLanguageModelStatic {
  availability: (options?: unknown) => Promise<'available' | 'downloadable' | 'downloading' | 'unavailable'>
  create: (options?: unknown) => Promise<ChromeLanguageModelSession>
}

function chromeModel(): ChromeLanguageModelStatic | null {
  const candidate = (globalThis as unknown as { LanguageModel?: ChromeLanguageModelStatic }).LanguageModel
  return candidate && typeof candidate.availability === 'function' ? candidate : null
}

const CHROME_LANGUAGE_OPTIONS = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
}

export const chromeEngine: UnderstandingEngine = {
  location: 'on-device',
  timeoutMs: 60000,
  async status() {
    const model = chromeModel()
    if (!model) return { engine: 'chrome-ai', status: 'unavailable', reason: 'no-prompt-api' }
    try {
      return { engine: 'chrome-ai', status: await model.availability(CHROME_LANGUAGE_OPTIONS) }
    } catch {
      return { engine: 'chrome-ai', status: 'unavailable', reason: 'availability-error' }
    }
  },
  async interpret({ transcript, language, signal }) {
    const model = chromeModel()
    if (!model) throw new Error('Chrome built-in AI unavailable')
    const session = await model.create({
      ...CHROME_LANGUAGE_OPTIONS,
      signal,
      initialPrompts: [{ role: 'system', content: buildInstructions(language) }],
    })
    try {
      return await session.prompt(buildUserPrompt(transcript, { compact: true }), {
        responseConstraint: INTERPRETATION_SCHEMA,
        signal,
      })
    } finally {
      session.destroy()
    }
  },
}

/* ---------- Cloud: Groq / OpenAI with a user-supplied key ---------- */

/** `strict` = the provider enforces the JSON Schema while decoding; otherwise only valid JSON is guaranteed and coerceDraft checks the shape. */
const CLOUD: Record<Exclude<LlmProvider, 'none'>, { url: string; model: string; strict: boolean }> = {
  groq: { url: 'https://api.groq.com/openai/v1/chat/completions', model: 'llama-3.3-70b-versatile', strict: false },
  openai: { url: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini', strict: true },
}

export function resolveApiKey(settings: AppSettings, provider: LlmProvider): string {
  if (provider === 'groq') return settings.groqApiKey.trim() || (import.meta.env.VITE_GROQ_API_KEY ?? '').trim()
  if (provider === 'openai') return settings.openaiApiKey.trim() || (import.meta.env.VITE_OPENAI_API_KEY ?? '').trim()
  return ''
}

export function cloudEngine(provider: Exclude<LlmProvider, 'none'>): UnderstandingEngine {
  return {
    location: 'cloud',
    timeoutMs: 20000,
    async status(settings) {
      return resolveApiKey(settings, provider)
        ? { engine: provider, status: 'available' }
        : { engine: provider, status: 'unavailable', reason: 'key-not-set' }
    },
    async interpret({ transcript, language, settings, signal }) {
      const config = CLOUD[provider]
      const response = await fetch(config.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${resolveApiKey(settings, provider)}` },
        body: JSON.stringify({
          model: config.model,
          temperature: 0,
          response_format: config.strict
            ? { type: 'json_schema', json_schema: { name: 'agreement', strict: true, schema: INTERPRETATION_SCHEMA } }
            : { type: 'json_object' },
          messages: [
            { role: 'system', content: buildInstructions(language) },
            { role: 'user', content: buildUserPrompt(transcript, { compact: false }) },
          ],
        }),
        signal,
      })
      if (!response.ok) throw new Error(`${provider} ${response.status}`)
      const data = (await response.json()) as { choices?: { message?: { content?: string } }[] }
      const content = data.choices?.[0]?.message?.content
      if (!content) throw new Error(`${provider} returned an empty response`)
      return content
    },
  }
}

function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'))
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'))
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort)
        resolve(value)
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort)
        reject(error instanceof Error ? error : new Error(String(error)))
      },
    )
  })
}
