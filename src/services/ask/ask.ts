import { formatRate, formatRupees, formatTimestamp } from '../../i18n/format'
import { t } from '../../i18n/ui'
import { normalizeForParsing } from '../../lib/hindi'
import { LOCALES } from '../../i18n/locales'
import type { Language, LedgerEntry, SealedPact } from '../../types/pact'
import { buildDashboard, computeHisaab, type Hisaab } from '../ledger/derive'
import { balanceText, dateText, dayText, entryText, formatUnits, partyName, progressText } from '../ledger/words'

export type AskIntent = 'balance' | 'paid' | 'days' | 'week' | 'next' | 'active' | 'rate' | 'last'

export interface AskAnswer {
  intent: AskIntent | null
  text: string
  /** The agreement the answer is about, to offer "Open account". */
  pactId: string | null
  /** Every rupee amount in the answer, each taken from a computed hisaab (checked by tests). */
  numbers: number[]
}

// Cues on folded text (see normalizeForParsing). Order of INTENTS is the order they are tried.
const INTENTS: [AskIntent, RegExp][] = [
  ['week', /\b(is hafte|es hafte|hafte mein|this vik|this week|vikly|is vik)\b/],
  ['next', /\b(agla|agli|agle|next|kab dena|kab milega|kab milegi|kab dene|kab paisa|kab payment|vhen|payment day|kab tak)\b/],
  ['days', /\b(kitne din|kitna din|kitne dino|din kam|kam kiya|kam kia|days|vorked|vork|hajri|haziri|attendance|kitna kam|progress|kitne mahine)\b/],
  ['paid', /\b(mila|mile|mili|diya|diye|di hai|paid|received|gave|kitna paisa diya|advance kitna|kitna advance)\b/],
  ['rate', /\b(rate|majduri|mazduri|majdori|vage|vages|salary|kitne mein|kitna roj|per day|tay hua|tay hui|kitni mazduri)\b/],
  ['last', /\b(akhri|akhiri|last|latest|pichhli|pichli|recent)\b/],
  ['balance', /\b(baki|bakaya|due|ove|oved|oving|pending|dena hai|lena hai|kitna dena|kitne dene|balance|udhar|outstanding)\b/],
  ['active', /\b(kitne samjhaute|samjhaute|chal rahe|chalu|running|active|agreements|kaun kaun|list|sab)\b/],
]

/**
 * Kind of question. Hinglish / Hindi / English cues work on the folded text; the other eleven languages bring their
 * own cue words (locale `askCues`), matched as stems in the raw question so case endings do not matter.
 */
export function detectIntent(norm: string, raw = ''): AskIntent | null {
  const lower = raw.toLocaleLowerCase()
  for (const [intent, cue] of INTENTS) {
    if (cue.test(norm)) return intent
    if (lower && Object.values(LOCALES).some((loc) => loc?.askCues?.[intent]?.some((w) => w && lower.includes(w.toLocaleLowerCase())))) return intent
  }
  return null
}

function nameKey(name: string): string {
  return normalizeForParsing(name).replace(/\s+/g, ' ').trim()
}

/** Agreements whose worker or employer is named in the question (first name is enough, any script). */
export function findNamed(norm: string, pacts: readonly SealedPact[]): SealedPact[] {
  const words = norm.split(' ')
  // A word that starts with the name also counts: case endings ("ரமேஷுக்கு", "Rameshko") stay attached.
  return pacts.filter((p) =>
    [p.contract.worker_name, p.contract.employer_name].some((n) => {
      if (!n) return false
      const key = nameKey(n)
      return key.split(' ').some((part) => part.length >= 3 && words.some((w) => w === part || (w.startsWith(part) && w.length - part.length <= 6)))
    }),
  )
}

/** A capitalised word or a word after "ka/ki/ko/ne" that might be a name nobody in the list has. */
function unknownName(question: string, norm: string): string | null {
  const m = /\b([a-z]{3,})\s+(ka|ki|ke|ko|ne|se|par)\b/.exec(norm)
  const stop = /^(kitna|kitne|paisa|kam|din|hafte|agla|mera|meri|uska|unka|sab|kis|kaun|aj|kal|payment|advance|this|the)$/
  if (m && !stop.test(m[1])) return question.split(/\s+/).find((w) => normalizeForParsing(w) === m[1]) ?? m[1]
  return null
}

/**
 * Answers a question about the agreements on this phone ("Ramesh ka kitna baaki hai?", "agla paisa kab?").
 * Read-only by construction: it only reads computed hisaabs and fills fixed sentence templates, so it cannot
 * write a row or say a number the records do not hold.
 */
export function answerQuestion(question: string, pacts: readonly SealedPact[], ledger: Record<string, LedgerEntry[]>, language: Language, now = new Date(), replaced = new Set<string>()): AskAnswer {
  const norm = normalizeForParsing(question)
  if (!pacts.length) return { intent: null, text: t('askNoData', language), pactId: null, numbers: [] }
  const intent = detectIntent(norm, question)
  const live = pacts.filter((p) => !replaced.has(p.id))
  const named = findNamed(norm, live)
  const hisaabOf = (p: SealedPact): Hisaab => computeHisaab(p, ledger[p.id] ?? [])
  const w = (p: SealedPact) => partyName(p, 'worker', language)
  const e = (p: SealedPact) => partyName(p, 'employer', language)

  if (!named.length) {
    const unknown = unknownName(question, norm)
    if (unknown && intent && intent !== 'week' && intent !== 'next' && intent !== 'active') {
      return { intent, text: t('askWho', language, { name: unknown }), pactId: null, numbers: [] }
    }
  }
  if (!intent) return { intent: null, text: t('askUnknown', language), pactId: null, numbers: [] }

  const dash = buildDashboard(live, ledger, now, replaced)
  if (intent === 'week') return { intent, text: t('ansWeek', language, { n: formatUnits(dash.daysThisWeek) }), pactId: null, numbers: [] }
  if (intent === 'next') {
    const next = dash.nextPayment
    if (!next) return { intent, text: t('ansNoNextPay', language), pactId: null, numbers: [] }
    const h = hisaabOf(next.pact)
    const due = Math.max(0, h.balance)
    return { intent, text: t('ansNextPay', language, { date: dateText(next.date, language), worker: w(next.pact), amount: formatRupees(due) }), pactId: next.pact.id, numbers: [due] }
  }
  if (intent === 'active') {
    const list = dash.active.map(({ pact, hisaab }) => `${w(pact)} (${pact.contract.trade.replace(/\s*\(.*\)/, '')}, ${balanceText(hisaab, pact, language)})`).join('; ')
    return { intent, text: t('ansActive', language, { n: dash.active.length, list }), pactId: null, numbers: dash.active.map((a) => Math.abs(a.hisaab.balance)) }
  }

  const targets = named.length ? named : intent === 'balance' ? [] : dash.active.map((a) => a.pact)
  if (intent === 'balance' && !named.length) {
    const owing = dash.active.filter((a) => a.hisaab.balance > 0)
    if (!owing.length) return { intent, text: t('ansNothingDue', language), pactId: null, numbers: [] }
    const list = owing.map((a) => `${w(a.pact)} ${formatRupees(a.hisaab.balance)}`).join(', ')
    return { intent, text: t('ansBalanceAll', language, { amount: formatRupees(dash.toPay), list }), pactId: owing.length === 1 ? owing[0].pact.id : null, numbers: [dash.toPay, ...owing.map((a) => a.hisaab.balance)] }
  }

  const parts: string[] = []
  const numbers: number[] = []
  for (const p of targets) {
    const h = hisaabOf(p)
    switch (intent) {
      case 'balance':
        if (h.balance > 0) parts.push(t('ansBalanceOne', language, { worker: w(p), employer: e(p), amount: formatRupees(h.balance) }))
        else if (h.balance < 0) parts.push(t('ansAheadOne', language, { worker: w(p), amount: formatRupees(-h.balance) }))
        else parts.push(h.status === 'not-started' ? t('ansNoRows', language, { worker: w(p) }) : t('ansSettledOne', language, { worker: w(p), employer: e(p) }))
        numbers.push(Math.abs(h.balance))
        break
      case 'paid':
        parts.push(t('ansPaidOne', language, { worker: w(p), amount: formatRupees(h.paid), advance: formatRupees(h.advances) }))
        numbers.push(h.paid, h.advances)
        break
      case 'days':
        if (h.rateUnit === 'fixed_job') parts.push(t('ansJobOne', language, { worker: w(p), state: progressText(h, language) ?? '' }))
        else parts.push(t(h.rateUnit === 'per_month' ? 'ansMonthsOne' : 'ansDaysOne', language, { worker: w(p), employer: e(p), n: formatUnits(h.units) }))
        break
      case 'rate':
        parts.push(t('ansRate', language, { worker: w(p), rate: formatRate(p.contract.rate_amount, p.contract.rate_unit, language) ?? '', date: formatTimestamp(p.createdAt, language) }))
        numbers.push(p.contract.rate_amount)
        break
      case 'last': {
        const chain = ledger[p.id] ?? []
        const row = chain[chain.length - 1]
        parts.push(row ? t('ansLast', language, { worker: w(p), row: entryText(row, chain, p.contract.rate_unit, language), day: dayText(row.day, language, now) }) : t('ansNoRows', language, { worker: w(p) }))
        if (row?.amount) numbers.push(row.amount)
        break
      }
    }
  }
  if (!parts.length) return { intent, text: t('ansNothingDue', language), pactId: null, numbers: [] }
  return { intent, text: parts.join(' '), pactId: targets.length === 1 ? targets[0].id : null, numbers }
}
