import { formatRupees } from '../../i18n/format'
import { label } from '../../i18n/labels'
import { languageInfo, localize } from '../../i18n/languages'
import { WEEKDAYS } from '../parser/dictionaries'
import { t } from '../../i18n/ui'
import type { Language, LedgerEntry, Party, RateUnit, SealedPact } from '../../types/pact'
import { addDays, dayKey, type Hisaab } from './derive'
import type { SpokenEntry } from './spoken'

const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ''))

/** Who must confirm a row: it is confirmed by the party it counts against. */
export function confirmer(row: Pick<LedgerEntry, 'kind'> & { voidsRow?: LedgerEntry }): Party {
  if (row.kind === 'void' && row.voidsRow) return confirmer(row.voidsRow) === 'worker' ? 'employer' : 'worker'
  return row.kind === 'payment' ? 'worker' : 'employer'
}

export function partyName(pact: SealedPact, party: Party, language: Language): string {
  return (party === 'worker' ? pact.contract.worker_name : pact.contract.employer_name) ?? label(party, language)
}

/** "2 din kaam", "₹500 advance mila", "Poora kaam hua". */
export function rowText(row: Pick<SpokenEntry, 'kind' | 'units' | 'amount' | 'paymentKind'>, unit: RateUnit, language: Language): string {
  if (row.kind === 'payment') return t(row.paymentKind === 'advance' ? 'rowAdvance' : 'rowWage', language, { amount: formatRupees(row.amount ?? 0) })
  const units = row.units ?? 1
  if (unit === 'fixed_job') return t(units >= 1 ? 'rowJobDone' : 'rowJobHalf', language)
  if (unit === 'per_day' && units === 0.5) return t('rowHalfDay', language)
  return t(unit === 'per_month' ? 'rowWorkMonths' : 'rowWorkDays', language, { n: num(units) })
}

export function entryText(row: LedgerEntry, chain: readonly LedgerEntry[], unit: RateUnit, language: Language): string {
  if (row.kind === 'void') {
    const target = chain.find((r) => r.id === row.voids)
    return t('rowVoid', language, { what: target ? rowText(target as SpokenEntry, unit, language) : row.voids ?? '' })
  }
  return rowText(row as SpokenEntry, unit, language)
}

function localeFor(language: Language): string {
  return language === 'english' || language === 'hinglish' ? 'en-IN' : languageInfo(language).bcp47
}

/** "Aaj", "Kal", or "Mon, 30 Nov". */
export function dayText(day: string, language: Language, now = new Date()): string {
  if (day === dayKey(now)) return t('dayToday', language)
  if (day === dayKey(addDays(now, -1))) return t('dayYesterday', language)
  return dateText(new Date(`${day}T12:00:00`), language)
}

export function dateText(date: Date, language: Language): string {
  const latinScript = language === 'english' || language === 'hinglish'
  try {
    const text = date.toLocaleDateString(localeFor(language), { weekday: 'short', day: 'numeric', month: 'short' })
    // Some browsers have no month names for Punjabi, Odia or Assamese and answer in English ("Sat, 5 Dec") or "M12".
    if (!/\bM\d{1,2}\b/.test(text) && (latinScript || !/[A-Za-z]/.test(text))) return text
  } catch {
    // fall through
  }
  const weekday = localize(WEEKDAYS[(date.getDay() + 6) % 7].label, language)
  return `${weekday}, ${date.getDate()}/${date.getMonth() + 1}`
}

export function confirmationText(row: LedgerEntry, pact: SealedPact, language: Language): string {
  const c = row.confirmedBy
  if (row.source === 'sample' || !c) return t('bySample', language)
  const party = partyName(pact, c.party, language)
  if (c.method === 'tap') return t('byTap', language, { party })
  return c.match === 'match' ? t('byVoice', language, { party }) : t('rowVoiceUnchecked', language, { party })
}

/** One line summing up where the account stands, for lists, statements and spoken answers. */
export function balanceText(h: Hisaab, pact: SealedPact, language: Language): string {
  const worker = partyName(pact, 'worker', language)
  if (h.status === 'not-started') return t('balanceNone', language)
  if (h.balance > 0) return t('balanceOwed', language, { amount: formatRupees(h.balance), worker })
  if (h.balance < 0) return t('balanceAhead', language, { amount: formatRupees(-h.balance), worker })
  return t('balanceSettled', language)
}

/** "3.5 / 6 din", "1 / 6 mahine", "Kaam poora". */
export function progressText(h: Hisaab, language: Language): string | null {
  if (h.rateUnit === 'fixed_job') return t(h.units >= 1 ? 'jobDoneShort' : h.units > 0 ? 'jobHalfShort' : 'jobOpenShort', language)
  if (h.plannedUnits === null) return null
  return t(h.rateUnit === 'per_month' ? 'progressMonths' : 'progressDays', language, { done: num(h.units), planned: num(h.plannedUnits) })
}

export { num as formatUnits }
