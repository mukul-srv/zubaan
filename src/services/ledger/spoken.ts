import { findNumbers, normalizeForParsing } from '../../lib/hindi'
import { ADVANCE_CUE } from '../parser/dictionaries'
import type { PaymentKind, RateUnit } from '../../types/pact'
import { addDays, dayKey, weekdayOf } from './derive'

/** One row understood from a spoken sentence, before anyone confirms it. */
export interface SpokenEntry {
  kind: 'work' | 'payment'
  day: string
  units?: number
  amount?: number
  paymentKind?: PaymentKind
}

// Cues on folded text (normalizeForParsing: aa→a, ee→i, w→v, doubled consonants collapsed).
const PAYMENT_CUE =
  /\b(diya|diye|di|dia|mila|mile|mili|paya|paye|paid|pay|payment|pement|bhugtan|chukaya|chukta|rs|rupaye|rupae|rupay|rupaya|rupe|rupiya|rupis|rupees|advance|advans|adavans|peshgi|kharchi|kharcha|got|received|gave|given)\b/
const WORK_WORD = /\b(kam|vork|vorked|vorking|hajri|haziri|ataindens|atendans|attendance|din|day|days|mahina|month|shift|duty|dyuti|dihadi)\b/
const DONE_WORD = /\b(kiya|kia|kari|hua|hui|aya|aye|ai|came|pura|puri|khatam|done|complete|completed|finished|today|aj)\b/
const HALF = /\b(adha|adhe|half)\b/
const DAY_UNIT = /^(din|dino|dinon|day|days|dihadi|shift)$/
const MONTH_UNIT = /^(mahine|mahina|mahinon|month|months)$/
const JOB_DONE = /\b(pura|puri|khatam|done|complete|completed|finished)\b/
const NEGATED = /\b(nahi|nahin|nhi|not|no|didn)\b/

const TODAY = /\b(aj|today|abhi)\b/
const YESTERDAY = /\b(kal|yesterday)\b/
const DAY_BEFORE = /\b(parso|parson)\b|day before yesterday/

function whichDay(norm: string, raw: string, today: Date): string {
  if (DAY_BEFORE.test(norm)) return dayKey(addDays(today, -2))
  // In a record of what already happened, "kal" means yesterday.
  if (YESTERDAY.test(norm)) return dayKey(addDays(today, -1))
  if (TODAY.test(norm)) return dayKey(today)
  const weekday = weekdayOf(raw)
  if (weekday !== null) return dayKey(addDays(today, -((today.getDay() - weekday + 7) % 7)))
  return dayKey(today)
}

function wordAfter(norm: string, end: number): string {
  return norm.slice(end).trim().split(' ')[0] ?? ''
}

/** Money said in the sentence: the largest number that reads as rupees (not a count of days or months). */
function amountIn(norm: string): number | null {
  let best: number | null = null
  for (const token of findNumbers(norm)) {
    const after = wordAfter(norm, token.end)
    if (DAY_UNIT.test(after) || MONTH_UNIT.test(after)) continue
    if (token.value < 10 || token.value > 10_000_000) continue
    if (best === null || token.value > best) best = token.value
  }
  return best
}

function unitsIn(norm: string, unit: RateUnit): number {
  const half = HALF.test(norm)
  if (unit === 'fixed_job') return half ? 0.5 : 1
  const want = unit === 'per_month' ? MONTH_UNIT : DAY_UNIT
  for (const token of findNumbers(norm)) {
    if (want.test(wordAfter(norm, token.end)) && token.value > 0 && token.value <= 31) return token.value
  }
  return half ? 0.5 : 1
}

/**
 * Understands a short spoken note about an agreement — "aaj kaam kiya", "do din kaam hua", "500 advance diya",
 * "कल 800 रुपये मिले" — as hisaab rows. Returns [] when nothing clear was said. Rows are only saved after the
 * party they count against confirms them, so a wrong guess costs a "Nahi", never a wrong record.
 */
export function parseSpokenEntry(text: string, unit: RateUnit, today: Date): SpokenEntry[] {
  const norm = normalizeForParsing(text)
  if (!norm) return []
  const day = whichDay(norm, text, today)
  const out: SpokenEntry[] = []
  const amount = amountIn(norm)
  if (amount !== null && (PAYMENT_CUE.test(norm) || text.includes('₹'))) {
    const paymentKind: PaymentKind = ADVANCE_CUE.test(norm) || /\b(kharchi|kharcha)\b/.test(norm) ? 'advance' : 'wage'
    out.push({ kind: 'payment', day, amount, paymentKind })
  }
  const workSaid = WORK_WORD.test(norm) && (DONE_WORD.test(norm) || unit !== 'fixed_job')
  // "800 roz" / "do din ka paisa" are about money, not work: with an amount, work needs its own verb.
  const moneyOnly = out.length > 0 && !/\b(kam|vork|vorked|hajri|haziri|attendance|duty)\b/.test(norm)
  if (workSaid && !moneyOnly && !NEGATED.test(norm)) {
    if (unit === 'fixed_job' && !JOB_DONE.test(norm) && !HALF.test(norm)) return out
    out.push({ kind: 'work', day, units: unitsIn(norm, unit) })
  }
  return out
}
