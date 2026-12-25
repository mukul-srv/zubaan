import type { PactDraft } from '../../../types/pact'
import { safetyMetrics } from './metrics'
import { parseHeuristic } from '../heuristic'
import { schemaErrors } from '../../understanding/schema'
import { CORPUS, type EvalItem, type EvalLanguage, type Expected } from './corpus'

export const FIELDS = [
  'worker_name',
  'employer_name',
  'trade',
  'rate_amount',
  'rate_unit',
  'duration',
  'perks',
  'settlement_day',
] as const satisfies readonly (keyof Expected)[]

export type EvalField = (typeof FIELDS)[number]

export interface Tally {
  correct: number
  total: number
}

interface FieldFailure {
  id: string
  language: EvalLanguage
  field: EvalField
  expected: string
  got: string
}

export interface EvalReport {
  safety: ReturnType<typeof safetyMetrics>
  items: number
  /** All fields of all items. */
  overall: Tally
  /** Items where every field matched. */
  fullyCorrect: Tally
  perField: Record<EvalField, Tally>
  perLanguage: Record<EvalLanguage, Tally>
  /** Perks counted one by one across the corpus (precision = right / given, recall = right / expected). */
  perkItems: { truePositive: number; given: number; expected: number }
  /** The parser gave an amount, and it is not the agreed one (a missing amount is not counted here). */
  wrongAmounts: { id: string; expected: number; got: number }[]
  failures: FieldFailure[]
  /** Parser outputs that do not match the interpretation JSON Schema the model engines are held to. */
  schemaInvalid: number
}

/** Light normalisation: Unicode NFC, trim, collapse spaces, case-fold. */
function norm(value: string): string {
  return value.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()
}

function show(value: unknown): string {
  if (value === null || value === undefined) return '∅'
  if (Array.isArray(value)) return value.length === 0 ? '[]' : `[${value.join(', ')}]`
  return String(value)
}

function sameText(expected: string | null, got: string | null): boolean {
  if (expected === null || got === null) return expected === got
  return norm(expected) === norm(got)
}

function samePerks(expected: string[], got: string[]): boolean {
  const a = new Set(expected.map(norm))
  const b = new Set(got.map(norm))
  return a.size === b.size && [...a].every((p) => b.has(p))
}

function fieldMatches(field: EvalField, expected: Expected, got: PactDraft): boolean {
  switch (field) {
    case 'rate_amount':
      return got.rate_amount === expected.rate_amount
    case 'rate_unit':
      return got.rate_unit === expected.rate_unit
    case 'perks':
      return samePerks(expected.perks, got.perks)
    default:
      return sameText(expected[field], got[field])
  }
}

const tally = (): Tally => ({ correct: 0, total: 0 })

export function scoreCorpus(corpus: readonly EvalItem[] = CORPUS): EvalReport {
  return scoreDrafts(corpus.map(item => ({ ...item, got: parseHeuristic(item.transcript, item.language) })))
}

export function scoreDrafts(rows: readonly (EvalItem & { got: PactDraft })[]): EvalReport {
  const perField = Object.fromEntries(FIELDS.map((f) => [f, tally()])) as Record<EvalField, Tally>
  const perLanguage: Record<EvalLanguage, Tally> = { hinglish: tally(), hindi: tally(), english: tally() }
  const overall = tally()
  const fullyCorrect = tally()
  const perkItems = { truePositive: 0, given: 0, expected: 0 }
  const wrongAmounts: EvalReport['wrongAmounts'] = []
  const failures: FieldFailure[] = []
  let schemaInvalid = 0

  for (const item of rows) {
    const { got } = item
    let allRight = true
    const { raw_transcript: _t, ...fields } = got
    if (schemaErrors({ ...fields, summary: null, conditions: [], unclear_points: [] }).length > 0) schemaInvalid++
    for (const field of FIELDS) {
      const ok = fieldMatches(field, item.expected, got)
      for (const t of [perField[field], perLanguage[item.language], overall]) {
        t.total++
        if (ok) t.correct++
      }
      if (!ok) {
        allRight = false
        failures.push({ id: item.id, language: item.language, field, expected: show(item.expected[field]), got: show(got[field]) })
      }
    }
    fullyCorrect.total++
    if (allRight) fullyCorrect.correct++

    const expectedPerks = new Set(item.expected.perks.map(norm))
    const gotPerks = new Set(got.perks.map(norm))
    perkItems.expected += expectedPerks.size
    perkItems.given += gotPerks.size
    perkItems.truePositive += [...gotPerks].filter((p) => expectedPerks.has(p)).length

    if (got.rate_amount !== null && got.rate_amount !== item.expected.rate_amount) {
      wrongAmounts.push({ id: item.id, expected: item.expected.rate_amount, got: got.rate_amount })
    }
  }

  return { safety: safetyMetrics(rows), items: rows.length, overall, fullyCorrect, perField, perLanguage, perkItems, wrongAmounts, failures, schemaInvalid }
}

function pct(t: Tally): string {
  return t.total === 0 ? '–' : `${((100 * t.correct) / t.total).toFixed(1)}%`
}

function cell(text: string): string {
  return text.replace(/\|/g, '\\|')
}

/** Markdown summary; `withFailures` adds the full failure list. */
export function toMarkdown(report: EvalReport, opts: { date?: string; withFailures?: boolean } = {}): string {
  const lines: string[] = []
  if (opts.date) lines.push(`Date: ${opts.date}`, '')
  lines.push(
    `Corpus: ${report.items} labelled conversations (${(Object.keys(report.perLanguage) as EvalLanguage[])
      .map((l) => `${report.perLanguage[l].total / FIELDS.length} ${l}`)
      .join(', ')}). Parser: offline rules (\`parseHeuristic\`).`,
    '',
    '| Measure | Correct | Accuracy |',
    '| --- | --- | --- |',
    `| **All fields** | ${report.overall.correct}/${report.overall.total} | **${pct(report.overall)}** |`,
    `| Conversations with every field right | ${report.fullyCorrect.correct}/${report.fullyCorrect.total} | ${pct(report.fullyCorrect)} |`,
  )
  for (const f of FIELDS) lines.push(`| ${f} | ${report.perField[f].correct}/${report.perField[f].total} | ${pct(report.perField[f])} |`)
  for (const l of Object.keys(report.perLanguage) as EvalLanguage[]) {
    lines.push(`| language: ${l} (all fields) | ${report.perLanguage[l].correct}/${report.perLanguage[l].total} | ${pct(report.perLanguage[l])} |`)
  }
  const { truePositive, given, expected } = report.perkItems
  lines.push(
    '',
    `Schema-valid outputs: ${report.items - report.schemaInvalid}/${report.items}.`,
    '',
    `Perks one by one: precision ${truePositive}/${given}, recall ${truePositive}/${expected}.`,
    '',
    `**Wrong amounts** (parser gave a wage that is not the agreed one; a missing wage is not counted): ${report.wrongAmounts.length}` +
      (opts.withFailures && report.wrongAmounts.length > 0
        ? ` (${report.wrongAmounts.map((w) => `${w.id}: expected ${w.expected}, got ${w.got}`).join('; ')})`
        : ''),
  )
  lines.push('', '| Conversation measure | Count | Rate | Wilson 95% CI |', '| --- | --- | --- | --- |')
  for (const [key, { count, total, fraction, ci95 }] of Object.entries(report.safety)) {
    const percent = (n: number) => `${(100 * n).toFixed(1)}%`
    lines.push(`| ${key} | ${count}/${total} | ${fraction === null ? '–' : percent(fraction)} | ${ci95?.map(percent).join('–') ?? '–'} |`)
  }
  if (opts.withFailures) {
    lines.push('', `## Failures (${report.failures.length})`, '', '| id | field | expected | parser gave |', '| --- | --- | --- | --- |')
    for (const f of report.failures) lines.push(`| ${f.id} | ${f.field} | ${cell(f.expected)} | ${cell(f.got)} |`)
  }
  return lines.join('\n')
}
