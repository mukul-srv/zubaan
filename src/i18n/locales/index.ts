import type { Language } from '../../types/pact'
import type { LabelKey } from '../labels'
import type { UiKey } from '../ui'
import * as assamese from './assamese'
import * as bengali from './bengali'
import * as gujarati from './gujarati'
import * as kannada from './kannada'
import * as malayalam from './malayalam'
import * as marathi from './marathi'
import * as odia from './odia'
import * as punjabi from './punjabi'
import * as tamil from './tamil'
import * as telugu from './telugu'
import * as urdu from './urdu'

interface Locale {
  ui: Partial<Record<UiKey, string>>
  labels: Partial<Record<LabelKey, string>>
}

/** Translations beyond the three core languages (Hinglish, Hindi, English live inline in ui.ts / labels.ts). */
export const LOCALES: Partial<Record<Language, Locale>> = {
  assamese,
  bengali,
  gujarati,
  kannada,
  malayalam,
  marathi,
  odia,
  punjabi,
  tamil,
  telugu,
  urdu,
}
