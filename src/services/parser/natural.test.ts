import { describe, expect, it } from 'vitest'
import { extractName } from '../../hooks/useVoiceTurn'
import { classifyReply } from '../../i18n/format'
import { t } from '../../i18n/ui'
import { parseHeuristic } from './heuristic'

describe('natural replies', () => {
  it('takes a "no problem" yes as yes, not as a refusal', () => {
    for (const text of ['Haan, koi dikkat nahi', 'theek hai koi problem nahi', 'koi baat nahi', 'No problem', 'हाँ, कोई दिक्कत नहीं', 'कोई बात नहीं, ठीक है']) {
      expect(classifyReply(text), text).toBe('yes')
    }
  })

  it('still hears a refusal inside or after a "no problem" phrase', () => {
    expect(classifyReply('koi dikkat nahi, par recording nahi')).toBe('no')
    expect(classifyReply('nahi')).toBe('no')
    expect(classifyReply('नहीं, रिकॉर्ड मत करो')).toBe('no')
  })

  it('accepts everyday yes words', () => {
    for (const text of ['bilkul', 'chalega', 'chalo theek', 'बिल्कुल', 'चलेगा']) expect(classifyReply(text), text).toBe('yes')
  })

  it('reads the name from the short phrase people are now asked to say', () => {
    expect(extractName('Main Ramesh, haan theek hai')).toBe('Ramesh')
    expect(extractName('main Sunita haan')).toBe('Sunita')
    expect(extractName('मैं रमेश, हाँ ठीक है')).toBe('रमेश')
    expect(extractName('Main sehmat hoon')).toBeNull()
  })
})

describe('saying the terms once', () => {
  it('understands the example sentence shown while listening, in Hinglish, Hindi and English', async () => {
    for (const language of ['hinglish', 'hindi', 'english'] as const) {
      const sentence = t('sayTermsExample', language).replace(/^[^"]*"|"[^"]*$/g, '')
      const draft = parseHeuristic(sentence, language)
      expect(draft.rate_amount, sentence).toBe(800)
      expect(draft.rate_unit, sentence).toBe('per_day')
      expect(draft.duration, sentence).toMatch(/6/)
      expect(draft.trade, sentence).toMatch(/paint|putai|पुताई/i)
      expect(draft.settlement_day, sentence).toBeTruthy()
    }
  })
})
