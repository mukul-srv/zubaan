import { capitalizeWords, findNumbers, fold, normalizeForParsing, transliterate, type NumberToken } from '../../lib/hindi'
import { localize, type Localized } from '../../i18n/languages'
import type { Language, PactDraft, RateUnit } from '../../types/pact'
import {
  ADVANCE_CUE,
  ADVANCE_LABEL,
  AGREEMENT_CUE,
  CURRENCY,
  DURATION_LABELS,
  DURATION_UNITS,
  EMPLOYER_CUES,
  EVERY_CUE,
  HONORIFIC_LATIN,
  LEAVE_CUE,
  NATIVE_AGREEMENT,
  NATIVE_CURRENCY_STEMS,
  NATIVE_DURATION_STEMS,
  NATIVE_UNIT_CUES,
  LEAVE_LABEL,
  MONTH_DATE,
  MONTH_DATE_LABEL,
  NAME_STOPWORDS,
  NEGATION_AFTER,
  NEGATION_BEFORE,
  NOT_A_DURATION_AFTER,
  ONGOING_CUE,
  ONGOING_LABEL,
  PERKS,
  SETTLEMENT_CUE,
  SETTLEMENT_PATTERNS,
  TRADES,
  UNIT_CUES,
  WEEKDAYS,
  WORKER_CUES,
} from './dictionaries'

interface Context {
  text: string
  numbers: NumberToken[]
  language: Language
}

function wordsBefore(text: string, index: number, count: number): string[] {
  return text.slice(0, index).trim().split(/\s+/).filter(Boolean).slice(-count)
}

function wordsAfter(text: string, index: number, count: number): string[] {
  return text.slice(index).trim().split(/\s+/).filter(Boolean).slice(0, count)
}

function formatCount(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100)
}

function isNegated(text: string, start: number, end: number): boolean {
  return NEGATION_AFTER.test(text.slice(end)) || NEGATION_BEFORE.test(text.slice(Math.max(0, start - 20), start))
}

function advanceTokens(ctx: Context): NumberToken[] {
  return ctx.numbers.filter((n) => {
    if (n.value < 50) return false
    const before = ctx.text.slice(Math.max(0, n.start - 30), n.start)
    // The cue just before may belong to an earlier number ("advance 1000, aur roz 800"): only if no number sits between.
    const between = before.slice(before.search(ADVANCE_CUE) >= 0 ? before.search(ADVANCE_CUE) : before.length)
    const cueBefore = ADVANCE_CUE.test(before) && !/\d|\b(sau|hajar|hundred|thousand)\b/.test(between.replace(ADVANCE_CUE, ''))
    const after = ctx.text.slice(n.end, n.end + 22)
    const cueAfter = new RegExp(`^\\s*(rs |rupaye |rupae |rupees |rupe |ka |ki |ke )?${ADVANCE_CUE.source}`).test(after)
    return cueBefore || cueAfter
  })
}

function hasCurrency(ctx: Context, token: NumberToken): boolean {
  const near = [...wordsBefore(ctx.text, token.start, 2), ...wordsAfter(ctx.text, token.end, 2)]
  return near.some((w) => CURRENCY.test(w) || NATIVE_CURRENCY_STEMS.some((stem) => w.startsWith(stem)))
}

function unitNear(ctx: Context, token: NumberToken): RateUnit | null {
  const after = ctx.text.slice(token.end, token.end + 32).split(/ \. |\bnot\b/)[0]
  const before = ctx.text.slice(Math.max(0, token.start - 22), token.start).split(' . ').at(-1) ?? ''
  for (const window of [after, before]) {
    for (const cue of [...UNIT_CUES, ...NATIVE_UNIT_CUES]) {
      if (cue.pattern.test(window)) return cue.unit
    }
  }
  return null
}

interface RateResult {
  amount: number | null
  unit: RateUnit | null
  token: NumberToken | null
}

/** A number that is a count of days/months or a date, not money. */
function isCountOrDate(ctx: Context, n: NumberToken): boolean {
  const [next] = wordsAfter(ctx.text, n.end, 1)
  if (!next) return false
  return DURATION_UNITS.some((u) => u.pattern.test(next)) || /^(tarikh|tareekh|date|baje|ghante|ghanta|log|admi|kamre|rooms?|rums?|floor|flor|saal|sal|years?)$/.test(next)
}

function saidAsAgreed(ctx: Context, n: NumberToken): boolean {
  const next = ctx.numbers.find((m) => m.start > n.end)
  const sentenceEnd = ctx.text.indexOf(' . ', n.end)
  const stop = Math.min(next ? next.start : Infinity, sentenceEnd === -1 ? Infinity : sentenceEnd)
  const tail = ctx.text.slice(n.end, Number.isFinite(stop) ? stop : undefined).split(' ').slice(0, 6).join(' ')
  const head = ctx.text.slice(Math.max(0, n.start - 16), n.start)
  return FIRM_AGREEMENT.test(tail) || FIRM_AGREEMENT.test(head) || NATIVE_AGREEMENT.test(tail) || SETTLED_HEAD.test(head) || /^\s*((sahi|thik)( hai)?|par bat paki|par paka)/.test(ctx.text.slice(n.end, n.end + 16))
}

function wageCandidates(ctx: Context, excluded: NumberToken[]): NumberToken[] {
  return ctx.numbers.filter(
    (n) =>
      n.value >= 50 &&
      !excluded.includes(n) &&
      !/^\s*se (kam|jyada|zyada) nahi/.test(ctx.text.slice(n.end, n.end + 20)) &&
      (hasCurrency(ctx, n) || unitNear(ctx, n) !== null || (n.value >= 100 && !isCountOrDate(ctx, n) && saidAsAgreed(ctx, n))),
  )
}

function agreedCandidates(ctx: Context, candidates: NumberToken[]): NumberToken[] {
  return candidates.filter((n) => {
    const sentenceEnd = ctx.text.indexOf(' . ', n.end)
    const tail = ctx.text.slice(n.end, sentenceEnd === -1 ? undefined : sentenceEnd)
    const head = ctx.text.slice(Math.max(0, n.start - 20), n.start)
    return AGREEMENT_CUE.test(tail) || AGREEMENT_CUE.test(head) || NATIVE_AGREEMENT.test(tail) || NATIVE_AGREEMENT.test(head)
  })
}

function isRejectedAmount(ctx: Context, n: NumberToken): boolean {
  const before = ctx.text.slice(0, n.start)
  const after = ctx.text.slice(n.end)
  return /\bnot (?:rs |inr )?$/.test(before) || /^\s*(?:(?:rupaye|rupe|rs) )?(?:nahi|nahin|nai)(?:$| \.| \d)/.test(after)
}

function extractRate(ctx: Context, excluded: NumberToken[]): RateResult {
  // Keep the conflict check conservative, but don't assert a rejected price or a nearby count.
  const candidates = wageCandidates(ctx, excluded).filter((n) => {
    if (isRejectedAmount(ctx, n)) return false
    // These Hindi rate expressions also start with a duration word.
    return !isCountOrDate(ctx, n) || /^\s*(?:din (?:ka|ke)|mahina|mahine)\b/.test(ctx.text.slice(n.end))
  })
  if (candidates.length === 0) return { amount: null, unit: null, token: null }

  const agreed = agreedCandidates(ctx, candidates)
  const chosen = (agreed.length > 0 ? agreed : candidates)[(agreed.length > 0 ? agreed : candidates).length - 1]

  let unit = unitNear(ctx, chosen)
  // "Poore kaam ka 2000? ... 1800 final": the agreed figure keeps the basis the offers were made on.
  if (!unit) unit = candidates.filter((n) => n !== chosen).map((n) => unitNear(ctx, n)).filter((u): u is RateUnit => u !== null).at(-1) ?? null
  if (!unit && !ctx.numbers.some((n) => isRejectedAmount(ctx, n))) {
    const present = [...UNIT_CUES, ...NATIVE_UNIT_CUES].filter((cue) => cue.pattern.test(ctx.text))
    if (present.length === 1) unit = present[0].unit
  }
  return { amount: Math.round(chosen.value), unit, token: chosen }
}

function extractDuration(ctx: Context, rateToken: NumberToken | null, rateUnit: RateUnit | null): string | null {
  const found: { n: NumberToken; label: string }[] = []
  for (const n of ctx.numbers) {
    if (n === rateToken || n.value <= 0 || n.value > 400) continue
    const [nextWord] = wordsAfter(ctx.text, n.end, 1)
    if (!nextWord) continue
    const unit =
      DURATION_UNITS.find((u) => u.pattern.test(nextWord)) ??
      NATIVE_DURATION_STEMS.find((u) => u.stems.some((stem) => nextWord.startsWith(stem)))
    if (!unit) continue
    const unitEnd = ctx.text.indexOf(nextWord, n.end) + nextWord.length
    if (NOT_A_DURATION_AFTER.test(ctx.text.slice(unitEnd))) continue
    const before = wordsBefore(ctx.text, n.start, 1)[0] ?? ''
    if (/^(har|per|every|prati|each|a)$/.test(before)) continue
    if (/\b(hafte|hafta|vik|mahine|mahina|month)\s+(mein|men|me|main|in|a)\s*$/.test(ctx.text.slice(Math.max(0, n.start - 18), n.start))) continue
    if (/\b(bin|been|experience|umar|age)\b[^.]{0,25}$/.test(ctx.text.slice(Math.max(0, n.start - 40), n.start))) continue
    const gap = rateToken ? ctx.text.slice(Math.min(n.start, rateToken.end), Math.max(n.start, rateToken.end)) : ''
    if (rateToken && n.value === 1 && Math.abs(n.start - rateToken.end) < 24 && !gap.includes(' . ')) continue
    if (rateToken && Math.abs(n.start - rateToken.end) < 4) continue
    found.push({ n, label: localize(DURATION_LABELS[unit.kind], ctx.language)(formatCount(n.value), n.value !== 1) })
  }
  if (found.length > 0) {
    // A later duration only replaces an earlier one when someone corrected it ("do din, nahi teen din").
    const [first, ...rest] = found
    const corrected = rest.filter((d) => /(^|\s)(nahi|nahin|nai|no)(\s|$)/.test(ctx.text.slice(first.n.end, d.n.start)))
    return (corrected.at(-1) ?? first).label
  }
  const single = /\b(take|takes|for|lagega)\s+(a|one)\s+(vik|hafta|month|mahina|day|din)\b/.exec(ctx.text)
  if (single) {
    const kind = /^(vik|hafta)$/.test(single[3]) ? 'week' : /^(month|mahina)$/.test(single[3]) ? 'month' : 'day'
    return localize(DURATION_LABELS[kind], ctx.language)('1', false)
  }
  if (ONGOING_CUE.test(ctx.text) && rateUnit === 'per_month') return localize(ONGOING_LABEL, ctx.language)
  return null
}

function extractTrade(ctx: Context): string | null {
  let best: { label: string; score: number; index: number } | null = null
  TRADES.forEach((trade, index) => {
    const matches = ctx.text.match(trade.pattern)
    const score = matches?.length ?? 0
    if (score > 0 && (!best || score > best.score)) best = { label: localize(trade.label, ctx.language), score, index }
  })
  return (best as { label: string } | null)?.label ?? null
}

function weekdayAt(text: string): { label: string; index: number; end: number }[] {
  const found: { label: string; index: number; end: number }[] = []
  for (const day of WEEKDAYS) {
    const re = new RegExp(day.pattern.source, 'g')
    for (const m of text.matchAll(re)) found.push({ label: day.label.hinglish, index: m.index, end: m.index + m[0].length })
  }
  return found.sort((a, b) => a.index - b.index)
}

function localizedWeekday(hinglishLabel: string, language: Language): string {
  const entry = WEEKDAYS.find((d) => d.label.hinglish === hinglishLabel)
  return entry ? localize(entry.label, language) : hinglishLabel
}

function isLeaveContext(text: string, index: number, end: number): boolean {
  const around = text.slice(Math.max(0, index - 14), end + 16)
  return /\b(chhuti|chuti|off|leave|holiday)\b/.test(around)
}

function extractSettlement(ctx: Context): string | null {
  const { text, language } = ctx
  const everyWord: Localized = { hinglish: 'Har', hindi: 'हर', english: 'Every', marathi: 'दर', urdu: 'ہر', punjabi: 'ਹਰ', gujarati: 'દર' }
  const days = weekdayAt(text).filter((d) => !isLeaveContext(text, d.index, d.end))

  // Keep a work start out of the payment slot, even if the next sentence mentions pay.
  const candidates = days.filter(({ index, end }) => {
    const before = text.slice(0, index)
    const after = text.slice(end)
    return !/\b(?:(?:vork|job|shift) (?:starts?|begins?)|join(?:ing)?)(?: on| from)?\s*$/.test(before)
      && !/^\s+se\s+(?:kam|shuru|suru|start|join)\b/.test(after)
  })
  const withCue = candidates.find(({ index, end }) => {
    const before = text.slice(Math.max(0, index - 40), index).split('.').pop() ?? ''
    const after = text.slice(end, end + 40).split('.')[0]
    return SETTLEMENT_CUE.test(before) || SETTLEMENT_CUE.test(after)
  })
  const pickDay = (d: { label: string; index: number }) => {
    const label = localizedWeekday(d.label, language)
    return EVERY_CUE.test(text.slice(Math.max(0, d.index - 12), d.index)) ? `${localize(everyWord, language)} ${label}` : label
  }
  if (withCue) return pickDay(withCue)

  const date = MONTH_DATE.exec(text)
  if (date) {
    const day = parseInt(date[1], 10)
    if (day >= 1 && day <= 31) return localize(MONTH_DATE_LABEL, language)(day)
  }

  for (const entry of SETTLEMENT_PATTERNS) {
    if (entry.pattern.test(text)) return localize(entry.label, language)
  }

  if (candidates.length > 0) return pickDay(candidates[candidates.length - 1])
  return null
}

/** "subah ka nashta banana hai": the food is the job, not a perk. */
function isCookingTask(text: string, index: number): boolean {
  const start = text.lastIndexOf(' . ', index) + 1
  const end = text.indexOf(' . ', index)
  const sentence = text.slice(start, end === -1 ? undefined : end)
  return /\b(banan\w*|banvan\w*|banavan\w*|cuk\w*|cook\w*)\b/.test(sentence) && !/\b(milega|milegi|denge|dunga|dungi|included|provided|free)\b/.test(sentence)
}

function extractPerks(ctx: Context, advances: NumberToken[]): string[] {
  const { text, language } = ctx
  const perks: string[] = []

  for (const perk of PERKS) {
    const re = new RegExp(perk.pattern.source, 'g')
    for (const m of text.matchAll(re)) {
      if ((perk.key === 'meals' || perk.key === 'tea') && isCookingTask(text, m.index)) continue
      if (!isNegated(text, m.index, m.index + m[0].length)) {
        perks.push(localize(perk.label, language))
        break
      }
    }
  }

  for (const m of text.matchAll(LEAVE_CUE)) {
    const start = m.index
    const end = start + m[0].length
    if (isNegated(text, start, end)) continue
    const count = ctx.numbers.find((n) => n.end <= start && start - n.end <= 3 && n.value < 31) ?? null
    const day = weekdayAt(text.slice(Math.max(0, start - 16), start))[0] ?? weekdayAt(text.slice(end).replace(/^\s*(har|every|each)\s+/, '').slice(0, 14))[0] ?? null
    const perMonth = /\b(mahine|mahina|month|a month)\b/.test(text.slice(Math.max(0, start - 30), end + 16))
    const weekdayLabel = day ? localizedWeekday(day.label, language) : null
    perks.push(localize(LEAVE_LABEL, language)(count ? count.value : null, perMonth, weekdayLabel))
    break
  }

  const advance = advances[advances.length - 1]
  if (advance) perks.push(localize(ADVANCE_LABEL, language)(Math.round(advance.value)))

  return [...new Set(perks)]
}

type Role = 'worker' | 'employer'

interface NameHit {
  name: string
  index: number
  end: number
  role: Role | null
  inferred?: boolean
}

const DEVA_WORD = '[\\u0900-\\u0963\\u0966-\\u097F]+'
const DEVA_HONORIFIC = '(?:मिसेज\\u093C?|मिस्टर|श्रीमती|श्री)'

const INTRO_PATTERNS: readonly RegExp[] = [
  /\b(?:mera naam|mera nam|my name is|my name's)\s+((?:mr|mrs|ms|shri|smt)\.?\s+)?([A-Za-z]+)(?:\s+([A-Z][a-z]+))?/gi,
  /\b(?:main|mai|i am|i'm)\s+((?:mr|mrs|ms|shri|smt)\.?\s+)?([A-Za-z]+)(?=\s*(?:[,.!?]|\bhoon\b|\bhun\b|\bhu\b|\bji\b|$))/gi,
  /\b()([A-Za-z]+)\s+(?:naam hai|nam hai|is my name)\b/gi,
  /\b(?:naam|nam)\s+((?:mr|mrs|ms|shri|smt)\.?\s+)?([A-Za-z]+)\s+(?:hai|he)\b/gi,
  /\b(?:naam hai|nam hai|naam he)\s+((?:mr|mrs|ms|shri|smt)\.?\s+)?([A-Za-z]+)\b/gi,
  /\b(?:mujhe|mujhko|hume)\s+(?:sab\s+|sabhi\s+|log\s+)?()([A-Za-z]+)\s+(?:bolte|kehte|kahte|bulate)\b/gi,
  /\b(?:this is|myself)\s+((?:mr|mrs|ms)\.?\s+)?([a-z]{3,})(?=\s*[,!.?]\s*(?:i|we)\b)/gi,
  /\b(?:this is|i am|i'm|myself)\s+((?:Mr|Mrs|Ms)\.?\s+)?([A-Z][a-z]{2,})\b/g,
  /\b(?:[Mm]ain|[Mm]ai|I am|I'm|I’m)\s+((?:Mr|Mrs|Ms|Shri|Smt)\.?\s+)?([A-Z][A-Za-z']+)(?:\s+([A-Z][a-z]+))?(?!\s+(?:se|mein|me|ka|ki|ke|ko|from|in|at|here|the)\b)/g,
  /\b()([A-Z][a-z]+)\s+here\b/g,
  /\b(?:naam|nam)\s+()([A-Za-z]+)(?=\s*[.,!?]|$)/gi,
  /\b(?:main|mai|i am|i'm)\s+()([A-Za-z]+)\s+(?:aunty|uncle|sir|madam|sahab|ji)\b/gi,
  /\b(?:main|mai)\s+()([A-Za-z]+)(?=\s+[a-z]+(?:\s+[a-z]+){0,5}\s+(?:karta|karti)\s+(?:hoon|hun|hu)\b)/gi,
  /\bcall me\s+()([A-Z][a-z]+)/g,
  new RegExp(`(?:मेरा नाम)\\s+(${DEVA_HONORIFIC}\\s+)?(${DEVA_WORD})`, 'g'),
  new RegExp(`(?:मैं)\\s+(${DEVA_HONORIFIC}\\s+)?(${DEVA_WORD})(?:\\s+(${DEVA_WORD}))?(?=\\s*(?:[,।.!?]|हूँ|हूं|जी|$))`, 'g'),
  new RegExp(`()(${DEVA_WORD})\\s+नाम है`, 'g'),
  new RegExp(`(?:^|\\s)नाम\\s+(${DEVA_HONORIFIC}\\s+)?(${DEVA_WORD})(?:\\s+है)`, 'g'),
  new RegExp(`नाम है\\s+(${DEVA_HONORIFIC}\\s+)?(${DEVA_WORD})`, 'g'),
  new RegExp(`(?:^|\\s)नाम\\s+()(${DEVA_WORD})(?=\\s*[।,.!?]|$)`, 'g'),
  new RegExp(`मुझे\\s+(?:सब\\s+|सभी\\s+|लोग\\s+)?()(${DEVA_WORD})\\s+(?:बोलते|कहते|बुलाते)`, 'g'),
]

/** Introductions that name the role outright ("I'm the owner, Mr. Batra"). */
const ROLE_PATTERNS: readonly { pattern: RegExp; role: Role }[] = [
  { pattern: /\b(?:owner|ovner|contractor|malik|employer)[,\s]+((?:mr|mrs|ms|shri|smt)\.?\s+)?([a-z]{3,})(?:\s+([A-Z][a-z]+))?/gi, role: 'employer' },
]

const ADDRESS_PATTERNS: readonly { pattern: RegExp; role: Role }[] = [
  { pattern: /\b([A-Z][a-z]{2,})\s+(?:bhaiya|bhai|didi)\b/g, role: 'worker' },
  { pattern: /\b([A-Z][a-z]{2,})\s+(?:ji|sahab|saab|madam|sir)\b/g, role: 'employer' },
  { pattern: new RegExp(`(${DEVA_WORD})\\s+(?:भैया|भाई|दीदी)`, 'g'), role: 'worker' },
  { pattern: new RegExp(`(${DEVA_WORD})\\s+(?:जी|साहब|साब|मैडम)`, 'g'), role: 'employer' },
]

function isPlausibleName(word: string): boolean {
  const folded = fold(transliterate(word).toLowerCase())
  if (folded.length < 3 || NAME_STOPWORDS.has(folded)) return false
  if (findNumbers(folded).length > 0) return false
  const probe = ` ${folded} `
  if (TRADES.some((t) => new RegExp(t.pattern.source).test(probe))) return false
  if (WEEKDAYS.some((d) => d.pattern.test(probe))) return false
  return !new RegExp(WORKER_CUES.source).test(probe) && !new RegExp(EMPLOYER_CUES.source).test(probe)
}

function nearestCueDistance(normalized: string, cues: RegExp, from: number, to: number): number {
  let best = Infinity
  for (const m of normalized.matchAll(new RegExp(cues.source, 'g'))) {
    const distance = m.index >= to ? (m.index - to) * 0.5 : m.index + m[0].length <= from ? from - (m.index + m[0].length) : 0
    best = Math.min(best, distance)
  }
  return best
}

function inferRole(original: string, index: number, end: number): Role | null {
  const left = normalizeForParsing(original.slice(Math.max(0, index - 80), index))
  const self = normalizeForParsing(original.slice(index, end))
  const right = normalizeForParsing(original.slice(end, end + 80))
  const joined = `${left} ${self} ${right}`
  const from = left.length + 1
  const to = from + self.length
  const worker = nearestCueDistance(joined, WORKER_CUES, from, to)
  const employer = nearestCueDistance(joined, EMPLOYER_CUES, from, to)
  if (worker === Infinity && employer === Infinity) return null
  return worker <= employer ? 'worker' : 'employer'
}

const WORKER_VERB = /\b(kar(a)?t[ae]|kar(a)?ti|\w+ati hun|\w+ata hun|chala raha|i do|i vork|i m a|i am a|i take)\b/
const EMPLOYER_NEED = /\b(chahiy\w*|chahie|\w+van[ae]|\w+vani|\w+vane|kar(a)?n[aei] hai|karne hain|karane hain|nids?|vant|mere|meri|mera (ghar|flat)|my (house|home|flat|mother|father|papa|wife|kids?)|ham[ei]n|hum[ei]n|hume|hame|ovner)\b/

/**
 * What the speaker says around a name tells who they are: a trade or "I do X" is a worker, "I need X done" is an
 * employer. Looks at the same sentence first; only if that says nothing does it read the next sentence.
 */
function clauseRole(original: string, start: number, end: number): Role | null {
  const verdict = (clause: string): Role | null => {
    const text = normalizeForParsing(clause)
    // The person hiring or paying can mention a trade without practising it.
    if (/\b(?:i|ve) (?:vil |l )?(?:pay|hire)\b|\b(?:karvaunga|karvaungi|rakhna hai)\b/.test(text)) return 'employer'
    const worker = (TRADES.some((t) => new RegExp(t.pattern.source).test(text)) ? 1 : 0) + (WORKER_VERB.test(text) ? 1 : 0)
    const employer = EMPLOYER_NEED.test(text) ? 2 : 0
    return worker > employer ? 'worker' : employer > worker ? 'employer' : null
  }
  const sentenceStart = Math.max(original.slice(0, start).search(/[.?!।][^.?!।]*$/) + 1, start - 50)
  const before = original.slice(Math.max(0, sentenceStart), start)
  const stop = original.slice(end).search(/[.?!।]/)
  const same = original.slice(end, stop === -1 ? end + 40 : end + Math.min(stop, 40))
  const own = verdict(before + ' ' + same)
  if (own || stop === -1) return own
  const rest = original.slice(end + stop + 1)
  if (/^\s*(main|mai|mera|my name|i am|i'm|i’m|मैं|मेरा)\s/i.test(rest)) return null
  const next = rest.search(/[.?!।]/)
  return verdict(before + ' ' + same + ' ' + rest.slice(0, next === -1 ? 40 : Math.min(next, 40)))
}

function cleanName(honorific: string | undefined, first: string, second: string | undefined): string | null {
  if (!isPlausibleName(first)) return null
  const parts = [first]
  if (second && (isPlausibleName(second) || (/^[A-Z]/.test(second) && second.length > 2 && isPlausibleName(second.toLowerCase() + 'x')))) parts.push(second)
  const name = parts.map((p) => (/[ऀ-ॿ]/.test(p) ? p : capitalizeWords(p.toLowerCase()))).join(' ')
  const title = honorific?.trim()
  if (!title) return name
  const normalizedTitle = HONORIFIC_LATIN.test(title) ? capitalizeWords(title.replace(/\.?$/, '.').toLowerCase()) : title
  return `${normalizedTitle} ${name}`
}

function extractNames(original: string): { worker: string | null; employer: string | null } {
  const text = original.normalize('NFC').replace(/’/g, "'")
  const hits: NameHit[] = []
  for (const pattern of INTRO_PATTERNS) {
    for (const m of text.matchAll(new RegExp(pattern.source, pattern.flags))) {
      const name = cleanName(m[1], m[2], m[3])
      if (!name) continue
      const end = m.index + m[0].length
      const local = clauseRole(text, m.index, end)
      hits.push({ name, index: m.index, end, role: local ?? inferRole(text, m.index, end), inferred: !local })
    }
  }
  for (const { pattern, role } of ROLE_PATTERNS) {
    for (const m of text.matchAll(new RegExp(pattern.source, pattern.flags))) {
      const name = cleanName(m[1], m[2], m[3])
      if (name) hits.push({ name, index: m.index, end: m.index + m[0].length, role })
    }
  }
  // Overlapping introduction patterns can recognize both a full name and its
  // first name. They describe one speaker, not the two sides of the agreement.
  hits.sort((a, b) => a.index - b.index || b.end - a.end)
  for (let i = hits.length - 1; i > 0; i--) {
    if (hits[i].index < hits[i - 1].end) hits.splice(i, 1)
  }

  // Give a speaker's own clause priority over cues borrowed from the other speaker.
  hits.sort((a, b) => Number(!!a.inferred) - Number(!!b.inferred))
  const result: Record<Role, string | null> = { worker: null, employer: null }
  const assigned = new Set<string>()
  for (const hit of hits) {
    if (assigned.has(hit.name) || !hit.role || result[hit.role]) continue
    result[hit.role] = hit.name
    assigned.add(hit.name)
  }
  for (const hit of hits) {
    if (assigned.has(hit.name) || !hit.role) continue
    const other: Role = hit.role === 'worker' ? 'employer' : 'worker'
    if (!result[other]) {
      result[other] = hit.name
      assigned.add(hit.name)
    }
  }
  for (const hit of hits) {
    if (assigned.has(hit.name) || hit.role) continue
    const free: Role | null = !result.worker ? 'worker' : !result.employer ? 'employer' : null
    if (free) {
      result[free] = hit.name
      assigned.add(hit.name)
    }
  }
  for (const { pattern, role } of ADDRESS_PATTERNS) {
    if (result[role]) continue
    for (const m of text.matchAll(new RegExp(pattern.source, pattern.flags))) {
      const name = cleanName(undefined, m[1], undefined)
      if (name && !assigned.has(name)) {
        result[role] = name
        assigned.add(name)
        break
      }
    }
  }
  return result
}

/**
 * Deterministic entity extraction for Hinglish, Devanagari Hindi and English
 * transcripts. Values that were not spoken are returned as null.
 */
/** A counter-offer is answered with a no ('700 chalega? Nahi sahab...'). */
const REJECTION = /(^|\s)(nahi|nahin|nai|no|nope|mat)(\s|$)/
/** A deal word just before an amount ("thik hai 1100"). */
const SETTLED_HEAD = /(thik hai|chalo|okay|ok|done|fine|agrid|agred|deal)\s*$/
/** Words that close a deal, as opposed to an offer ("chalega?"). */
const FIRM_AGREEMENT = /(^|\s)(pakka|paka|final|fainal|fix|fixed|tay|done|confirm|confirmed)(\s|$)/

export interface AmountOption {
  value: number
  /** A few words around where the amount was said, so people recognise the moment. */
  quote: string
}

/**
 * Normal haggling ("900? 700? ... 800 pakka") is not a conflict: one amount was agreed. It IS a conflict when
 * two different amounts were each said with an agreement word, or several amounts were said and none was agreed.
 * Returns the distinct amounts (in the order first said) or null.
 */
export function findAmountConflict(transcript: string, language: Language): AmountOption[] | null {
  const text = normalizeForParsing(transcript)
  const ctx: Context = { text, numbers: findNumbers(text), language }
  const candidates = wageCandidates(ctx, advanceTokens(ctx))
  // Stricter than the parser's pick: an amount's own words end where the next amount starts, and an offer
  // answered with "nahi / no" is a rejected offer, not an agreement.
  const agreed = candidates.filter((n) => {
    const next = ctx.numbers.find((m) => m.start > n.end)
    const sentenceEnd = ctx.text.indexOf(' . ', n.end)
    const stop = Math.min(next ? next.start : Infinity, sentenceEnd === -1 ? Infinity : sentenceEnd)
    const tail = ctx.text.slice(n.end, Number.isFinite(stop) ? stop : undefined)
    const head = ctx.text.slice(Math.max(0, n.start - 20), n.start)
    const cue = AGREEMENT_CUE.test(tail) || AGREEMENT_CUE.test(head) || NATIVE_AGREEMENT.test(tail) || NATIVE_AGREEMENT.test(head)
    const firm = FIRM_AGREEMENT.test(tail.split(REJECTION)[0] ?? '') || FIRM_AGREEMENT.test(head)
    return firm || (cue && !REJECTION.test(tail))
  })
  const pool = agreed.length > 0 ? agreed : candidates
  const distinct = [...new Map(pool.map((n) => [Math.round(n.value), n])).values()]
  if (distinct.length < 2) return null
  return distinct.map((n) => ({
    value: Math.round(n.value),
    quote: [...wordsBefore(text, n.start, 4), text.slice(n.start, n.end), ...wordsAfter(text, n.end, 4)].join(' ').trim(),
  }))
}

function hasNegatedAgreement(ctx: Context, token: NumberToken): boolean {
  const previous = ctx.numbers.filter((n) => n.end < token.start).at(-1)
  const next = ctx.numbers.find((n) => n.start > token.end)
  const head = ctx.text.slice(previous?.end ?? 0, token.start).split(' . ').at(-1) ?? ''
  const tail = ctx.text.slice(token.end, next?.start).split(' . ')[0]
  return /\b(not|never|no|nahi|nahin|nai|nhi|mat|isn t|isnt)\b/.test(`${head} ${tail}`)
}

function monthlyDateCount(text: string): number {
  const dates = new Set<number>()
  for (const match of text.matchAll(new RegExp(MONTH_DATE, 'g'))) {
    dates.add(Number(match[1]))
    // Alternatives can share a date marker: “1st or 5th of every month”, “1 ya 5 tarikh”.
    const alternative = /\b(\d{1,2})(?:st|nd|rd|th)? (?:or|ya|aur|and) $/.exec(text.slice(0, match.index))
    if (alternative) dates.add(Number(alternative[1]))
  }
  return dates.size
}

export function ambiguousTerms(transcript: string) {
  const text = normalizeForParsing(transcript)
  const ctx: Context = { text, numbers: findNumbers(text), language: 'hinglish' }
  const { token } = extractRate(ctx, advanceTokens(ctx))
  const units = new Set([...UNIT_CUES, ...NATIVE_UNIT_CUES].filter((cue) => cue.pattern.test(text)).map((cue) => cue.unit))
  const days = weekdayAt(text).filter((d) => !isLeaveContext(text, d.index, d.end))
  const schedules = SETTLEMENT_PATTERNS.filter((entry) => entry.pattern.test(text)).length
  return {
    rate_amount: !!token && (!saidAsAgreed(ctx, token) || hasNegatedAgreement(ctx, token) || isCountOrDate(ctx, token) || !Number.isSafeInteger(token.value)),
    rate_unit: units.size > 1 || (!!token && !unitNear(ctx, token)),
    settlement_day: new Set(days.map((d) => d.label)).size + schedules + monthlyDateCount(text) > 1 || (days.length > 0 && !SETTLEMENT_CUE.test(text)),
  }
}

export function parseHeuristic(transcript: string, language: Language): PactDraft {
  const text = normalizeForParsing(transcript)
  const ctx: Context = { text, numbers: findNumbers(text), language }
  const advances = advanceTokens(ctx)
  const rate = extractRate(ctx, advances)
  const names = extractNames(transcript)

  return {
    worker_name: names.worker,
    employer_name: names.employer,
    trade: extractTrade(ctx),
    rate_amount: rate.amount,
    rate_unit: rate.unit,
    duration: extractDuration(ctx, rate.token, rate.unit),
    perks: extractPerks(ctx, advances),
    settlement_day: extractSettlement(ctx),
    raw_transcript: transcript.trim(),
  }
}
