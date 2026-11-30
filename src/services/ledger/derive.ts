import { WEEKDAYS } from '../parser/dictionaries'
import { findNumbers, normalizeForParsing } from '../../lib/hindi'
import type { LedgerEntry, RateUnit, SealedPact } from '../../types/pact'

/** What an agreement's hisaab adds up to. Every number is computed from the rows; nothing is stored. */
export interface Hisaab {
  rate: number
  rateUnit: RateUnit
  /** Days (per_day), months (per_month) or share of the job done (fixed_job, capped at 1). */
  units: number
  /** Planned units from the agreed duration, when it can be read ("3 din" → 3). */
  plannedUnits: number | null
  earned: number
  paid: number
  /** The part of `paid` given as advance. */
  advances: number
  /** earned − paid. Positive: still to be paid to the worker. Negative: paid ahead (advance not yet worked off). */
  balance: number
  /** Rows still counting (not cancelled by a void row), oldest first. */
  live: LedgerEntry[]
  /** Ids of rows that a void row cancelled. */
  voided: Set<string>
  lastDay: string | null
  status: 'not-started' | 'owed' | 'settled' | 'ahead'
}

export function liveRows(chain: readonly LedgerEntry[]): { live: LedgerEntry[]; voided: Set<string> } {
  const voided = new Set(chain.filter((r) => r.kind === 'void' && r.voids).map((r) => r.voids as string))
  return { live: chain.filter((r) => r.kind !== 'void' && !voided.has(r.id)), voided }
}

const DAY_WORD = /\b(din|dino|dinon|day|days)\b|दिन/
const MONTH_WORD = /\b(mahine|mahina|mahinon|month|months)\b|महीन/
const WEEK_WORD = /\b(hafte|hafta|hafton|vik|viks)\b|हफ़्त|हफ्त/

/** Reads the planned length from the agreed duration in the agreement's own unit, or null. */
export function plannedUnits(duration: string, unit: RateUnit): number | null {
  if (unit === 'fixed_job') return 1
  const norm = normalizeForParsing(duration)
  const n = findNumbers(norm)[0]?.value ?? (/\b(ek|one)\b/.test(norm) ? 1 : null)
  if (!n || n <= 0) return null
  if (unit === 'per_day') {
    if (DAY_WORD.test(norm) || DAY_WORD.test(duration)) return n
    if (WEEK_WORD.test(norm) || WEEK_WORD.test(duration)) return n * 7
    return null
  }
  return MONTH_WORD.test(norm) || MONTH_WORD.test(duration) ? n : null
}

export function computeHisaab(pact: Pick<SealedPact, 'contract'>, chain: readonly LedgerEntry[]): Hisaab {
  const { rate_amount: rate, rate_unit: rateUnit, duration } = pact.contract
  const { live, voided } = liveRows(chain)
  let units = 0
  let paid = 0
  let advances = 0
  for (const row of live) {
    if (row.kind === 'work') units += row.units ?? 0
    if (row.kind === 'payment') {
      paid += row.amount ?? 0
      if (row.paymentKind === 'advance') advances += row.amount ?? 0
    }
  }
  if (rateUnit === 'fixed_job') units = Math.min(1, units)
  const earned = Math.round(units * rate)
  const balance = earned - paid
  const lastDay = live.reduce<string | null>((max, r) => (max === null || r.day > max ? r.day : max), null)
  const status = live.length === 0 ? 'not-started' : balance > 0 ? 'owed' : balance < 0 ? 'ahead' : 'settled'
  return { rate, rateUnit, units, plannedUnits: plannedUnits(duration, rateUnit), earned, paid, advances, balance, live, voided, lastDay, status }
}

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDays(date: Date, n: number): Date {
  const out = new Date(date)
  out.setDate(out.getDate() + n)
  return out
}

/** Monday of the week that holds `date`. */
export function weekStart(date: Date): Date {
  const out = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  out.setDate(out.getDate() - ((out.getDay() + 6) % 7))
  return out
}

/** JS weekday (0 = Sunday) for each WEEKDAYS entry, which starts at Monday. */
const JS_DAY = [1, 2, 3, 4, 5, 6, 0]

/** Weekday named in a settlement-day label, in any language the app writes. */
export function weekdayOf(label: string): number | null {
  const norm = normalizeForParsing(label)
  for (let i = 0; i < WEEKDAYS.length; i++) {
    const entry = WEEKDAYS[i]
    if (entry.pattern.test(norm)) return JS_DAY[i]
    if (Object.values(entry.label).some((name) => !!name && label.includes(name))) return JS_DAY[i]
  }
  return null
}

const MONTH_DAY = /(\d{1,2})\s*(?:st|nd|rd|th)?\s*(?:of every month|of each month|tareekh|tarikh|तारीख)|(?:tareekh|tarikh|तारीख)\D{0,4}(\d{1,2})/i
const DAILY = /roz|rozana|daily|every evening|रोज़|रोज/i

/** Next date the agreed payment day falls on (today counts), or null when it is not a calendar rule. */
export function nextPaymentDate(settlement: string | null, from: Date): Date | null {
  if (!settlement) return null
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  if (DAILY.test(settlement)) return start
  const weekday = weekdayOf(settlement)
  if (weekday !== null) return addDays(start, (weekday - start.getDay() + 7) % 7)
  const m = MONTH_DAY.exec(normalizeForParsingKeepDigits(settlement))
  const dom = m ? Number(m[1] ?? m[2]) : NaN
  if (dom >= 1 && dom <= 31) {
    const candidate = new Date(start.getFullYear(), start.getMonth(), dom)
    return candidate < start ? new Date(start.getFullYear(), start.getMonth() + 1, dom) : candidate
  }
  return null
}

function normalizeForParsingKeepDigits(text: string): string {
  return text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966))
}

export interface Dashboard {
  /** Agreements with rows or still within their planned length. */
  active: { pact: SealedPact; hisaab: Hisaab }[]
  /** Sum of positive balances: money still to be paid across agreements. */
  toPay: number
  /** Sum of advances not yet worked off. */
  ahead: number
  /** Work days logged this week on per-day agreements. */
  daysThisWeek: number
  /** Soonest upcoming payment day among agreements that still owe money (or have not started). */
  nextPayment: { pact: SealedPact; date: Date } | null
}

export function buildDashboard(pacts: readonly SealedPact[], chains: Record<string, LedgerEntry[]>, now: Date, replaced: Set<string>): Dashboard {
  const monday = dayKey(weekStart(now))
  const active: Dashboard['active'] = []
  let toPay = 0
  let ahead = 0
  let daysThisWeek = 0
  let nextPayment: Dashboard['nextPayment'] = null
  for (const pact of pacts) {
    if (replaced.has(pact.id)) continue
    const chain = chains[pact.id] ?? []
    const hisaab = computeHisaab(pact, chain)
    const finished = hisaab.status === 'settled' && hisaab.plannedUnits !== null && hisaab.units >= hisaab.plannedUnits
    if (!finished) active.push({ pact, hisaab })
    if (hisaab.balance > 0) toPay += hisaab.balance
    if (hisaab.balance < 0) ahead += -hisaab.balance
    if (pact.contract.rate_unit === 'per_day') {
      for (const row of hisaab.live) if (row.kind === 'work' && row.day >= monday) daysThisWeek += row.units ?? 0
    }
    if (hisaab.balance > 0 || hisaab.status === 'not-started') {
      const date = nextPaymentDate(pact.contract.settlement_day, now)
      if (date && (!nextPayment || date < nextPayment.date)) nextPayment = { pact, date }
    }
  }
  return { active, toPay, ahead, daysThisWeek, nextPayment }
}
