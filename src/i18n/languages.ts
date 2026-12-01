import type { Language } from '../types/pact'

export type CoreLanguage = 'hinglish' | 'hindi' | 'english'

/** Text available in every core language, optionally translated into more Indian languages. */
export type Localized<T = string> = Record<CoreLanguage, T> & Partial<Record<Language, T>>

export function localize<T>(set: Localized<T>, language: Language): T {
  return set[language] ?? set.english
}

/** One or many: the singular only for exactly 1 (so "1 day", "0 days", "1.5 days"). Takes a number or its digits. */
export function plural(count: number | string, one: string, other: string): string {
  return Number(count) === 1 ? one : other
}

/** Fills {name:one|other} plural choices in a UI string from the matching variable, e.g. "{n} {n:day|days}". */
export function fillPlurals(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+):([^|{}]*)\|([^{}]*)\}/g, (whole, name: string, one: string, other: string) =>
    name in vars ? plural(vars[name], one, other) : whole,
  )
}

export interface LanguageInfo {
  id: Language
  /** Name in its own script, shown on the language chips. */
  native: string
  english: string
  /** BCP-47 tag for speech recognition and text-to-speech. */
  bcp47: string
  rtl?: boolean
  /** Description used when asking a language model to write in this language. */
  promptName: string
}

export const LANGUAGE_INFO: readonly LanguageInfo[] = [
  { id: 'hinglish', native: 'Hinglish', english: 'Hinglish', bcp47: 'hi-IN', promptName: 'romanized Hinglish (Hindi written in English letters), e.g. "3 din", "Painting (Putai)", "Shanivar"' },
  { id: 'hindi', native: 'हिंदी', english: 'Hindi', bcp47: 'hi-IN', promptName: 'Hindi in Devanagari script, e.g. "3 दिन", "पुताई", "शनिवार"' },
  { id: 'english', native: 'English', english: 'English', bcp47: 'en-IN', promptName: 'simple English, e.g. "3 days", "Painting", "Saturday"' },
  { id: 'bengali', native: 'বাংলা', english: 'Bengali', bcp47: 'bn-IN', promptName: 'Bengali in Bengali script' },
  { id: 'marathi', native: 'मराठी', english: 'Marathi', bcp47: 'mr-IN', promptName: 'Marathi in Devanagari script' },
  { id: 'gujarati', native: 'ગુજરાતી', english: 'Gujarati', bcp47: 'gu-IN', promptName: 'Gujarati in Gujarati script' },
  { id: 'punjabi', native: 'ਪੰਜਾਬੀ', english: 'Punjabi', bcp47: 'pa-IN', promptName: 'Punjabi in Gurmukhi script' },
  { id: 'tamil', native: 'தமிழ்', english: 'Tamil', bcp47: 'ta-IN', promptName: 'Tamil in Tamil script' },
  { id: 'telugu', native: 'తెలుగు', english: 'Telugu', bcp47: 'te-IN', promptName: 'Telugu in Telugu script' },
  { id: 'kannada', native: 'ಕನ್ನಡ', english: 'Kannada', bcp47: 'kn-IN', promptName: 'Kannada in Kannada script' },
  { id: 'malayalam', native: 'മലയാളം', english: 'Malayalam', bcp47: 'ml-IN', promptName: 'Malayalam in Malayalam script' },
  { id: 'odia', native: 'ଓଡ଼ିଆ', english: 'Odia', bcp47: 'or-IN', promptName: 'Odia in Odia script' },
  { id: 'urdu', native: 'اردو', english: 'Urdu', bcp47: 'ur-IN', rtl: true, promptName: 'Urdu in Urdu (Perso-Arabic) script' },
  { id: 'assamese', native: 'অসমীয়া', english: 'Assamese', bcp47: 'as-IN', promptName: 'Assamese in Assamese script' },
]

export const LANGUAGE_IDS: readonly Language[] = LANGUAGE_INFO.map((l) => l.id)

export function languageInfo(language: Language): LanguageInfo {
  return LANGUAGE_INFO.find((l) => l.id === language) ?? LANGUAGE_INFO[0]
}

/**
 * Voice language: Hinglish is spoken by a Hindi voice (converted to Devanagari first, see i18n/spoken.ts) —
 * an English voice mispronounces romanised Hindi. Every other language uses its own Indian voice.
 */
export function synthesisLang(language: Language): string {
  return languageInfo(language).bcp47
}

export function recognitionLang(language: Language): string {
  return languageInfo(language).bcp47
}
