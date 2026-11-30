import { missingMandatory, PENDING_TERM } from '../machine/pactMachine'
import type { DraftField, Language, PactContract, PactDraft, RateUnit } from '../types/pact'
import { label, type LabelKey } from './labels'

export const RATE_UNIT_LABELS: Record<RateUnit, Record<Language, string>> = {
  per_day: { hinglish: 'roz ka', hindi: 'रोज़ का', english: 'per day' },
  per_month: { hinglish: 'mahine ka', hindi: 'महीने का', english: 'per month' },
  fixed_job: { hinglish: 'poore kaam ka', hindi: 'पूरे काम का', english: 'for the whole job' },
}

export const RATE_UNIT_OPTIONS: readonly RateUnit[] = ['per_day', 'per_month', 'fixed_job']

export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`
}

export function formatRate(amount: number | null, unit: RateUnit | null, language: Language): string | null {
  if (amount === null) return null
  return unit ? `${formatRupees(amount)} ${RATE_UNIT_LABELS[unit][language]}` : formatRupees(amount)
}

export function pendingText(language: Language): string {
  return language === 'hinglish' ? PENDING_TERM : label('pending', language)
}

export function formatTimestamp(iso: string, language: Language): string {
  const locale = language === 'english' ? 'en-IN' : 'hi-IN'
  return new Date(iso).toLocaleString(language === 'hindi' ? locale : 'en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  })
}

function spokenTrade(trade: string): string {
  return trade.replace(/\s*\(.*?\)\s*/g, ' ').trim()
}

const FIELD_LABEL: Record<DraftField, LabelKey> = {
  worker_name: 'worker',
  employer_name: 'employer',
  trade: 'trade',
  rate_amount: 'rate',
  rate_unit: 'rateUnit',
  duration: 'duration',
  perks: 'perks',
  settlement_day: 'settlement',
}

export function fieldLabel(field: DraftField, language: Language): string {
  return label(FIELD_LABEL[field], language)
}

/** The readback, followed by any points the AI could not settle so both people hear them before agreeing. */
export function buildReadbackWithUnclear(draft: PactDraft, language: Language, unclear: string[]): string {
  const base = buildReadback(draft, language)
  if (unclear.length === 0 || missingMandatory(draft).length > 0) return base
  const points = unclear.slice(0, 2).join('; ')
  if (language === 'hindi') return `${base} पहले यह पक्का कर लें: ${points}।`
  if (language === 'english') return `${base} First, please confirm: ${points}.`
  return `${base} Pehle yeh pakka kar lein: ${points}.`
}

/** The natural-language summary spoken aloud before consent. */
export function buildReadback(draft: PactDraft | PactContract, language: Language): string {
  const missing = missingMandatory(draft as PactDraft)
  if (missing.length > 0) {
    const names = missing.filter((f) => f !== 'rate_unit' || !missing.includes('rate_amount')).map((f) => fieldLabel(f, language))
    if (language === 'hindi') return `कुछ शर्तें अभी बाकी हैं: ${names.join(', ')}। कृपया इन्हें भरें, फिर सहमति दें।`
    if (language === 'english') return `Some terms are still pending: ${names.join(', ')}. Please fill them in before agreeing.`
    return `Kuch shartein abhi baaki hain: ${names.join(', ')}. Kripya inhe bharein, phir sehmati dein.`
  }

  const trade = spokenTrade(draft.trade ?? '')
  const amount = (draft.rate_amount ?? 0).toLocaleString('en-IN')
  const unit = draft.rate_unit ? RATE_UNIT_LABELS[draft.rate_unit][language] : ''
  const settlement = draft.settlement_day && draft.settlement_day !== PENDING_TERM ? draft.settlement_day : null

  if (language === 'hindi') {
    const settle = settlement ? `हिसाब ${settlement} को` : 'हिसाब का दिन अभी तय नहीं'
    return `तो बात पक्की हुई: ${draft.duration} का ${trade}, ${amount} रुपये ${unit}, ${settle}। दोनों सहमत हैं?`
  }
  if (language === 'english') {
    const settle = settlement ? `settlement on ${settlement}` : 'settlement day not yet decided'
    return `So it is agreed: ${trade} for ${draft.duration}, ${amount} rupees ${unit}, ${settle}. Do both of you agree?`
  }
  const settle = settlement ? `settlement ${settlement} ko` : 'settlement ka din abhi tay nahi'
  return `Toh baat pakki hui: ${draft.duration} ka ${trade}, ${amount} rupaye ${unit}, ${settle}. Dono sehmat hain?`
}

const AFFIRMATIVE = /(^|\s)(haan|han|haa|ha|haanji|ji haan|yes|yeah|yep|ok|okay|theek hai|thik hai|theek|pakka|manjoor|manzoor|sahi hai|done|agreed|हाँ|हां|हा|जी|ठीक|पक्का|मंज़ूर|मंजूर|सही)(\s|$|[.,!?।])/i
const NEGATIVE = /(^|\s)(nahi|nahin|no|nope|mat|नहीं|मत)(\s|$|[.,!?।])/i

export type VoiceReply = 'yes' | 'no' | null

export function classifyReply(text: string): VoiceReply {
  const t = text.toLowerCase().trim()
  if (!t) return null
  if (NEGATIVE.test(t)) return 'no'
  if (AFFIRMATIVE.test(t)) return 'yes'
  return null
}
