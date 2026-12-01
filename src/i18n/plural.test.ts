import { describe, expect, it } from 'vitest'
import { fillPlurals, plural } from './languages'
import { t, UI_KEYS } from './ui'

describe('plural', () => {
  it('uses the singular only for exactly one', () => {
    expect(plural(1, 'day', 'days')).toBe('day')
    expect(plural('1', 'day', 'days')).toBe('day')
    for (const n of [0, 2, 1.5, '0.5', '12']) expect(plural(n, 'day', 'days')).toBe('days')
  })

  it('fills {name:one|other} from the named variable and leaves unknown names alone', () => {
    expect(fillPlurals('{n} {n:day|days}', { n: 1 })).toBe('{n} day')
    expect(fillPlurals('{n} {n:day|days}', { n: 3 })).toBe('{n} days')
    expect(fillPlurals('{k:is|are}', { n: 1 })).toBe('{k:is|are}')
  })
})

describe('English counts read naturally', () => {
  it('"Work this week" says 1 day and 2 days', () => {
    expect(t('dashDaysN', 'english', { n: '1' })).toBe('1 day')
    expect(t('dashDaysN', 'english', { n: '2' })).toBe('2 days')
    expect(t('rowWorkMonths', 'english', { n: 1 })).toBe('1 month worked')
    expect(t('ansWeek', 'english', { n: 1 })).toBe('1 day of work was recorded this week.')
    expect(t('ansWeek', 'english', { n: 4 })).toBe('4 days of work were recorded this week.')
    expect(t('packAudioOk', 'english', { n: 1 })).toBe('1 recording matches what was sealed.')
  })

  it('Hinglish and Hindi stay invariant', () => {
    expect(t('dashDaysN', 'hinglish', { n: 1 })).toBe('1 din')
    expect(t('dashDaysN', 'hindi', { n: 2 })).toBe('2 दिन')
  })

  it('no English string still says "(s)"', () => {
    for (const key of UI_KEYS) expect(t(key, 'english'), key).not.toContain('(s)')
  })
})
