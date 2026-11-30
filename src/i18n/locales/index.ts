import type { Language } from '../../types/pact'
import type { LabelKey } from '../labels'
import type { UiKey } from '../ui'
/** Words that mark each kind of question in Ask Zubaan (matched as substrings, so stems work). */
export type AskCueIntent = 'balance' | 'paid' | 'days' | 'week' | 'next' | 'active' | 'rate' | 'last'

interface Locale {
  ui: Partial<Record<UiKey, string>>
  labels: Partial<Record<LabelKey, string>>
  askCues?: Partial<Record<AskCueIntent, string[]>>
}

/**
 * Translations beyond the three core languages (Hinglish, Hindi, English live inline in ui.ts / labels.ts).
 * Each is its own chunk: a phone downloads the language it uses first, the others later in idle time, so the
 * first screen is not held up by ten languages it will not show. Missing keys fall back to English meanwhile.
 */
export const LOCALES: Partial<Record<Language, Locale>> = {}

const LOADERS: Partial<Record<Language, () => Promise<Locale>>> = {
  assamese: () => import('./assamese'),
  bengali: () => import('./bengali'),
  gujarati: () => import('./gujarati'),
  kannada: () => import('./kannada'),
  malayalam: () => import('./malayalam'),
  marathi: () => import('./marathi'),
  odia: () => import('./odia'),
  punjabi: () => import('./punjabi'),
  tamil: () => import('./tamil'),
  telugu: () => import('./telugu'),
  urdu: () => import('./urdu'),
}

export const LOCALE_LANGUAGES = Object.keys(LOADERS) as Language[]

/** True when the language needs no download or has already arrived. */
export function localeReady(language: Language): boolean {
  return !LOADERS[language] || !!LOCALES[language]
}

export async function loadLocale(language: Language): Promise<void> {
  const load = LOADERS[language]
  if (!load || LOCALES[language]) return
  const mod = await load()
  LOCALES[language] = { ui: mod.ui, labels: mod.labels, askCues: (mod as { askCues?: Locale['askCues'] }).askCues }
}

export function loadAllLocales(): Promise<void> {
  return Promise.all(LOCALE_LANGUAGES.map(loadLocale)).then(() => undefined)
}
