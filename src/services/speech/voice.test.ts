import { describe, expect, it } from 'vitest'
import { buildReadback } from '../../i18n/format'
import { synthesisLang } from '../../i18n/languages'
import { hinglishToSpoken } from '../../i18n/spoken'
import { pickVoice } from './synthesis'

const v = (name: string, lang: string, localService = true) => ({ name, lang, localService })

describe('Indian voices', () => {
  it('Hinglish is spoken by a Hindi voice, never an English one', () => {
    expect(synthesisLang('hinglish')).toBe('hi-IN')
  })

  it('converts the Hinglish readback to Devanagari, keeping English words and names', () => {
    const text = buildReadback(
      { worker_name: 'Ramesh', employer_name: 'Sharma', trade: 'Painting (Putai)', rate_amount: 800, rate_unit: 'per_day', duration: '3 din', perks: ['Chai-nashta'], settlement_day: 'Shanivar', raw_transcript: '' },
      'hinglish',
    )
    const spoken = hinglishToSpoken(text)
    expect(spoken).toContain('तो बात पक्की हुई')
    expect(spoken).toContain('दिन')
    expect(spoken).toContain('शनिवार')
    expect(spoken).toContain('चाय')
    expect(spoken).toContain('Painting')
    expect(spoken).not.toMatch(/\b(pakki|baat|rupaye|sehmat)\b/i)
  })

  it('prefers natural Indian voices and never picks an American voice for Indian text', () => {
    const voices = [
      v('Microsoft David - English (United States)', 'en-US'),
      v('Google US English', 'en-US', false),
      v('Microsoft Hemant - Hindi (India)', 'hi-IN'),
      v('Microsoft Swara Online (Natural) - Hindi (India)', 'hi-IN', false),
      v('Microsoft Heera - English (India)', 'en-IN'),
    ]
    expect(pickVoice(voices, 'hi-IN')?.name).toMatch(/Swara Online \(Natural\)/)
    expect(pickVoice(voices, 'en-IN')?.name).toMatch(/Heera/)
    expect(pickVoice(voices, 'ta-IN')).toBeNull()
    expect(pickVoice([v('Google US English', 'en-US')], 'hi-IN')).toBeNull()
  })
})
