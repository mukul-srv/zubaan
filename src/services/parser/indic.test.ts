import { describe, expect, it } from 'vitest'
import { buildReadback, classifyReply } from '../../i18n/format'
import { label } from '../../i18n/labels'
import { LANGUAGE_INFO } from '../../i18n/languages'
import { normalizeDigits } from '../../lib/hindi'
import { parseHeuristic } from './heuristic'

describe('Indian-language numerals', () => {
  it('converts every script to ASCII digits', () => {
    expect(normalizeDigits('৭০০ ௮௦௦ ۶۰۰۰ ੫੦੦ ૩૦૦ ୨୦୦ ౧౨౦౦ ೪೫೦ ൯൦൦ ८००')).toBe('700 800 6000 500 300 200 1200 450 900 800')
  })
})

describe('basic extraction in other Indian languages', () => {
  it('Tamil: native numerals, rupee word and per-day cue', () => {
    const d = parseHeuristic('3 நாள் வேலை. ஒரு நாளுக்கு ௮௦௦ ரூபாய், சரி.', 'tamil')
    expect(d.rate_amount).toBe(800)
    expect(d.rate_unit).toBe('per_day')
    expect(d.duration).toBe('3 நாட்கள்')
  })

  it('Bengali: taka and daily wage', () => {
    const d = parseHeuristic('৫ দিনের কাজ, প্রতিদিন ৭০০ টাকা, পাকা।', 'bengali')
    expect(d.rate_amount).toBe(700)
    expect(d.rate_unit).toBe('per_day')
    expect(d.duration).toBe('5 দিন')
  })

  it('Urdu: Perso-Arabic numerals and monthly salary', () => {
    const d = parseHeuristic('مہینے کا ۶۰۰۰ روپے پکا، ۲ مہینے کا کام ہے۔', 'urdu')
    expect(d.rate_amount).toBe(6000)
    expect(d.rate_unit).toBe('per_month')
    expect(d.duration).toBe('2 مہینے')
  })

  it('Telugu: monthly pay', () => {
    const d = parseHeuristic('నెలకు 12000 రూపాయలు, సరే.', 'telugu')
    expect(d).toMatchObject({ rate_amount: 12000, rate_unit: 'per_month' })
  })

  it('still never invents a wage', () => {
    expect(parseHeuristic('நாளை வேலை தொடங்கலாம்.', 'tamil').rate_amount).toBeNull()
  })
})

describe('voice consent in many languages', () => {
  it.each([
    ['ஆமாம்', 'yes'],
    ['అవును సరే', 'yes'],
    ['হ্যাঁ, ঠিক আছে', 'yes'],
    ['ہاں ٹھیک ہے', 'yes'],
    ['ಹೌದು', 'yes'],
    ['ഇല്ല', 'no'],
    ['নহয়', 'no'],
    ['theek hai na', 'yes'],
    ['nahi', 'no'],
  ])('%s → %s', (text, expected) => {
    expect(classifyReply(text)).toBe(expected)
  })
})

describe('localized readback and labels', () => {
  const draft = {
    worker_name: null,
    employer_name: null,
    trade: 'Painting',
    rate_amount: 800,
    rate_unit: 'per_day' as const,
    duration: '3 நாட்கள்',
    perks: [],
    settlement_day: null,
    raw_transcript: '',
  }

  it('reads back in Tamil', () => {
    expect(buildReadback(draft, 'tamil')).toContain('800 ரூபாய்')
    expect(buildReadback(draft, 'tamil')).toContain('இருவருக்கும் சம்மதமா?')
  })

  it('every language has a native name, speech code and translated core labels', () => {
    for (const info of LANGUAGE_INFO) {
      expect(info.bcp47).toMatch(/^[a-z]{2}-IN$/)
      expect(label('workerYes', info.id).length).toBeGreaterThan(0)
      if (!['english', 'hinglish'].includes(info.id)) expect(label('agreement', info.id)).not.toBe('Agreement')
    }
  })
})
