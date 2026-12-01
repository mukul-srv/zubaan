import { describe, expect, it } from 'vitest'
import { LABELS, type LabelKey } from '../labels'
import { t, UI_KEYS } from '../ui'
import { detectIntent } from '../../services/ask/ask'
import { normalizeForParsing } from '../../lib/hindi'
import { loadAllLocales, LOCALES } from '.'

await loadAllLocales()

/** Labels whose meaning changed in the UX overhaul; every locale must re-translate them. */
const CHANGED_LABELS: LabelKey[] = ['draftPact', 'trade', 'rate', 'rateUnit', 'duration', 'perks', 'settlement', 'addPerk', 'confirmed', 'consent', 'basicExtraction']

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
/** '|'-separated option lists; {n:one|other} plural choices are not options. */
const options = (s: string) => s.replace(/\{\w+:[^{}]*\}/g, '').split('|').length

describe.each(Object.entries(LOCALES))('%s locale', (_name, locale) => {
  it('translates every UI string', () => {
    expect(UI_KEYS.filter((k) => !locale!.ui[k]?.trim())).toEqual([])
  })

  it('keeps {placeholders}, option counts and the typed confirmation word', () => {
    for (const key of UI_KEYS) {
      const english = t(key, 'english')
      const translated = locale!.ui[key] ?? ''
      expect(placeholders(translated), key).toEqual(placeholders(english))
      expect(options(translated), key).toBe(options(english))
    }
    expect(locale!.ui.deleteAllConfirm).toContain('MITAO')
  })

  it('names the bottom tabs differently from buttons on the same screen', () => {
    for (const [tab, button] of [['navCheck', 'check'], ['navAsk', 'askTitle'], ['navHome', 'home']] as const) {
      expect(locale!.ui[tab], tab).not.toBe(locale!.ui[button])
    }
  })

  it('Ask understands its own example questions (and they keep the order balance, days, next, week)', () => {
    const examples = (locale!.ui.askExamples ?? '').split('|')
    expect(examples.map((q) => detectIntent(normalizeForParsing(q), q))).toEqual(['balance', 'days', 'next', 'week'])
  })

  it('re-translates labels whose wording changed', () => {
    expect(CHANGED_LABELS.filter((k) => !locale!.labels[k]?.trim())).toEqual([])
    expect(Object.keys(locale!.labels).every((k) => k in LABELS)).toBe(true)
  })
})

describe.each(['hinglish', 'hindi', 'english'] as const)('%s (core) Ask examples', (language) => {
  it('are understood', () => {
    const examples = t('askExamples', language).split('|')
    expect(examples.map((q) => detectIntent(normalizeForParsing(q), q))).toEqual(['balance', 'days', 'next', 'week'])
  })
})
