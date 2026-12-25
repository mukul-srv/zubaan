import { expect, it } from 'vitest'
import { CHALLENGE } from './challenge'

it('keeps all 18 situations balanced across languages and price cards', () => {
  expect(CHALLENGE).toHaveLength(540)
  expect(new Set(CHALLENGE.map(row => row.id)).size).toBe(540)
  expect(new Set(CHALLENGE.map(row => row.transcript)).size).toBe(540)
  for (const language of ['hindi', 'hinglish', 'english']) {
    const groups = new Map<string, Set<number>>()
    for (const row of CHALLENGE.filter(item => item.language === language)) {
      const key = row.id.split(`-${language}-`)[0]
      const prices = groups.get(key) ?? new Set<number>()
      prices.add(row.expected.rate_amount)
      groups.set(key, prices)
    }
    expect(groups.size).toBe(18)
    for (const prices of groups.values()) expect(prices.size).toBe(10)
  }
})

it('renders complete conversations and consistent labels', () => {
  for (const { transcript, expected, tags } of CHALLENGE) {
    expect(transcript).not.toMatch(/\b(?:[WBRX]|undefined|null)\b/)
    expect(transcript.split(' / ').length).toBeGreaterThanOrEqual(3)
    for (const person of [expected.worker_name, expected.employer_name]) {
      if (person !== null) expect(transcript).toContain(person)
    }
    expect(expected.trade === null).toBe(tags?.includes('unknown-trade'))
    expect(!expected.worker_name && !expected.employer_name).toBe(tags?.includes('no-names'))
    expect(Number.isInteger(expected.rate_amount)).toBe(true)
    expect(expected.rate_amount).toBeGreaterThan(0)
    expect(['per_day', 'per_month', 'fixed_job']).toContain(expected.rate_unit)
    for (const perk of expected.perks) expect(perk.trim()).not.toBe('')
  }
})
