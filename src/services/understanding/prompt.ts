import { hasDevanagari, transliterate } from '../../lib/hindi'
import type { Language } from '../../types/pact'

const OUTPUT_LANGUAGE: Record<Language, string> = {
  hinglish: 'romanized Hinglish (Hindi written in English letters), e.g. "3 din", "Painting (Putai)", "Shanivar"',
  hindi: 'Hindi in Devanagari script, e.g. "3 दिन", "पुताई", "शनिवार"',
  english: 'simple English, e.g. "3 days", "Painting", "Saturday"',
}

/** JSON Schema of the interpretation every engine must return. */
export const INTERPRETATION_SCHEMA = {
  type: 'object',
  properties: {
    worker_name: { type: ['string', 'null'] },
    employer_name: { type: ['string', 'null'] },
    trade: { type: ['string', 'null'] },
    rate_amount: { type: ['number', 'null'] },
    rate_unit: { type: ['string', 'null'], enum: ['per_day', 'per_month', 'fixed_job', null] },
    duration: { type: ['string', 'null'] },
    perks: { type: 'array', items: { type: 'string' } },
    settlement_day: { type: ['string', 'null'] },
    summary: { type: ['string', 'null'] },
    conditions: { type: 'array', items: { type: 'string' } },
    unclear_points: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'worker_name',
    'employer_name',
    'trade',
    'rate_amount',
    'rate_unit',
    'duration',
    'perks',
    'settlement_day',
    'summary',
    'conditions',
    'unclear_points',
  ],
} as const

export function buildInstructions(language: Language): string {
  return [
    'You help informal workers in India record verbal work agreements. You read a conversation between a worker',
    '(painter, cook, carpenter, maid, driver, labourer…) and an employer, which may be in Hinglish, Hindi or English and',
    'usually includes bargaining. Work out the FINAL terms both people agreed to.',
    '',
    'Return ONLY one JSON object with these keys:',
    '- worker_name, employer_name: names exactly as spoken, or null.',
    '- trade: the kind of work, or null.',
    '- rate_amount: the final agreed wage in rupees as a plain number (no commas), or null. Never use an advance or a rejected offer.',
    '- rate_unit: "per_day", "per_month" or "fixed_job" (whole job for one price), or null.',
    '- duration: how long the work lasts, or null.',
    '- perks: extras such as meals, tea, leave days, travel money, materials provided, advance. [] if none.',
    '- settlement_day: when payment happens, or null.',
    '- summary: one or two short sentences describing the deal.',
    '- conditions: terms that change over time or depend on something, e.g. "first week 700, then 800", "half paid upfront". [] if none.',
    '- unclear_points: anything ambiguous or not settled that both people should confirm. [] if none.',
    '',
    'Rules: never guess or invent. If something was not clearly said, use null (or []) and mention it in unclear_points.',
    `Write all text values in ${OUTPUT_LANGUAGE[language]}.`,
  ].join('\n')
}

const HEAD_CHARS = 1500
const TAIL_CHARS = 6500

/** Long conversations are trimmed to the opening (introductions) and the end (final terms) to fit small on-device models. */
export function fitTranscript(transcript: string, limit = HEAD_CHARS + TAIL_CHARS): string {
  if (transcript.length <= limit) return transcript
  return `${transcript.slice(0, HEAD_CHARS)} […] ${transcript.slice(-TAIL_CHARS)}`
}

export interface PromptOptions {
  /** Small on-device models read romanized Hinglish better than Devanagari, and have tight input limits. */
  compact: boolean
}

export function buildUserPrompt(transcript: string, { compact }: PromptOptions): string {
  const text = transcript.trim()
  if (!hasDevanagari(text)) return `Conversation:\n"""${compact ? fitTranscript(text) : text}"""`
  const romanized = transliterate(text)
  if (compact) return `Conversation (Hindi, written in English letters):\n"""${fitTranscript(romanized)}"""`
  return `Conversation (original):\n"""${text}"""\n\nSame conversation in English letters:\n"""${romanized}"""`
}
