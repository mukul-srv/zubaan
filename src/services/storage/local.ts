import { LANGUAGE_IDS } from '../../i18n/languages'
import type { AppSettings, Language, LlmProvider, SealedPact, UnderstandingMode } from '../../types/pact'

const SETTINGS_KEY = 'zubaan.settings.v1'
const PACTS_KEY = 'zubaan.pacts.v1'
const MAX_PACTS = 50

const LANGUAGES: readonly Language[] = LANGUAGE_IDS
const PROVIDERS: readonly LlmProvider[] = ['none', 'groq', 'openai']
const MODES: readonly UnderstandingMode[] = ['auto', 'basic']

function defaultProvider(): LlmProvider {
  const fromEnv = import.meta.env.VITE_DEFAULT_LLM_PROVIDER
  return fromEnv && PROVIDERS.includes(fromEnv) ? fromEnv : 'none'
}

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'hinglish',
  understandingMode: 'auto',
  llmProvider: defaultProvider(),
  groqApiKey: '',
  openaiApiKey: '',
  speechRate: 0.95,
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as unknown) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage may be full or disabled (private mode); the app keeps working in memory.
  }
}

export function loadSettings(): AppSettings {
  const stored = readJson(SETTINGS_KEY) as Partial<AppSettings> | null
  if (!stored) return DEFAULT_SETTINGS
  return {
    language: LANGUAGES.includes(stored.language as Language) ? (stored.language as Language) : DEFAULT_SETTINGS.language,
    understandingMode: MODES.includes(stored.understandingMode as UnderstandingMode)
      ? (stored.understandingMode as UnderstandingMode)
      : DEFAULT_SETTINGS.understandingMode,
    llmProvider: PROVIDERS.includes(stored.llmProvider as LlmProvider)
      ? (stored.llmProvider as LlmProvider)
      : DEFAULT_SETTINGS.llmProvider,
    groqApiKey: typeof stored.groqApiKey === 'string' ? stored.groqApiKey : '',
    openaiApiKey: typeof stored.openaiApiKey === 'string' ? stored.openaiApiKey : '',
    speechRate:
      typeof stored.speechRate === 'number' && stored.speechRate >= 0.5 && stored.speechRate <= 1.5
        ? stored.speechRate
        : DEFAULT_SETTINGS.speechRate,
  }
}

export function saveSettings(settings: AppSettings): void {
  writeJson(SETTINGS_KEY, settings)
}

function isSealedPact(value: unknown): value is SealedPact {
  if (!value || typeof value !== 'object') return false
  const v = value as Partial<SealedPact>
  return typeof v.id === 'string' && typeof v.fingerprint === 'string' && !!v.contract && !!v.consent
}

export function loadPacts(): SealedPact[] {
  const stored = readJson(PACTS_KEY)
  return Array.isArray(stored) ? stored.filter(isSealedPact) : []
}

export function savePact(pact: SealedPact): SealedPact[] {
  const pacts = [pact, ...loadPacts().filter((p) => p.id !== pact.id)].slice(0, MAX_PACTS)
  writeJson(PACTS_KEY, pacts)
  return pacts
}

export function deletePact(id: string): SealedPact[] {
  const pacts = loadPacts().filter((p) => p.id !== id)
  writeJson(PACTS_KEY, pacts)
  return pacts
}

export function pactIdExists(id: string): boolean {
  return loadPacts().some((p) => p.id === id)
}
