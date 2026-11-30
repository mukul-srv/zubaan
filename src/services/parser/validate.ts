import { findNumbers, normalizeForParsing } from '../../lib/hindi'
import type { PactDraft, PactInsights, RateUnit } from '../../types/pact'

const RATE_UNITS: readonly RateUnit[] = ['per_day', 'per_month', 'fixed_job']

function asString(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed || /^(null|none|n\/a|unknown|not mentioned)$/i.test(trimmed)) return null
  return trimmed
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return Math.round(value)
  if (typeof value === 'string') {
    const parsed = Number(value.replace(/[₹,\s]/g, ''))
    if (Number.isFinite(parsed) && parsed > 0) return Math.round(parsed)
  }
  return null
}

function spokenNumbers(transcript: string): Set<number> {
  return new Set(findNumbers(normalizeForParsing(transcript)).map((n) => Math.round(n.value)))
}

function digitsAreSpoken(value: string, spoken: Set<number>): boolean {
  const digits = value.match(/\d+(?:\.\d+)?/g)
  if (!digits) return true
  return digits.every((d) => spoken.has(Math.round(parseFloat(d))))
}

function nameIsSpoken(name: string, transcript: string): boolean {
  const core = name.replace(/^(mr|mrs|ms|shri|smt)\.?\s+/i, '').split(/\s+/)[0]
  return core.length > 1 && transcript.toLowerCase().includes(core.toLowerCase())
}

/**
 * Coerces untrusted (LLM) output into a PactDraft and discards any value
 * that cannot be traced back to the spoken transcript.
 */
export function coerceDraft(raw: unknown, transcript: string): PactDraft {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const spoken = spokenNumbers(transcript)

  const worker = asString(obj.worker_name)
  const employer = asString(obj.employer_name)
  const amount = asNumber(obj.rate_amount)
  const unit = RATE_UNITS.includes(obj.rate_unit as RateUnit) ? (obj.rate_unit as RateUnit) : null
  const duration = asString(obj.duration)
  const settlement = asString(obj.settlement_day)
  const perks = Array.isArray(obj.perks)
    ? obj.perks.map(asString).filter((p): p is string => p !== null && digitsAreSpoken(p, spoken))
    : []

  return {
    worker_name: worker && nameIsSpoken(worker, transcript) ? worker : null,
    employer_name: employer && nameIsSpoken(employer, transcript) ? employer : null,
    trade: asString(obj.trade),
    rate_amount: amount !== null && spoken.has(amount) ? amount : null,
    rate_unit: amount !== null && spoken.has(amount) ? unit : null,
    duration: duration && digitsAreSpoken(duration, spoken) ? duration : null,
    perks: [...new Set(perks)],
    settlement_day: settlement && digitsAreSpoken(settlement, spoken) ? settlement : null,
    raw_transcript: transcript.trim(),
  }
}

/** Fills gaps in a primary draft with evidence-based values from a fallback draft. */
export function mergeDrafts(primary: PactDraft, fallback: PactDraft): PactDraft {
  const rateFromFallback = primary.rate_amount === null && fallback.rate_amount !== null
  return {
    worker_name: primary.worker_name ?? fallback.worker_name,
    employer_name: primary.employer_name ?? fallback.employer_name,
    trade: primary.trade ?? fallback.trade,
    rate_amount: primary.rate_amount ?? fallback.rate_amount,
    rate_unit: rateFromFallback ? fallback.rate_unit : (primary.rate_unit ?? fallback.rate_unit),
    duration: primary.duration ?? fallback.duration,
    perks: primary.perks.length > 0 ? primary.perks : fallback.perks,
    settlement_day: primary.settlement_day ?? fallback.settlement_day,
    raw_transcript: primary.raw_transcript,
  }
}

function groundedList(value: unknown, spoken: Set<number>, max: number): string[] {
  if (!Array.isArray(value)) return []
  const items = value.map(asString).filter((v): v is string => v !== null && digitsAreSpoken(v, spoken))
  return [...new Set(items)].slice(0, max)
}

/** Keeps model commentary only when every number it mentions was actually spoken. */
export function coerceInsights(raw: unknown, transcript: string): PactInsights {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const spoken = spokenNumbers(transcript)
  const summary = asString(obj.summary)
  return {
    summary: summary && digitsAreSpoken(summary, spoken) ? summary : null,
    conditions: groundedList(obj.conditions, spoken, 6),
    unclear: groundedList(obj.unclear_points ?? obj.unclear, spoken, 6),
  }
}

export const EMPTY_INSIGHTS: PactInsights = { summary: null, conditions: [], unclear: [] }
