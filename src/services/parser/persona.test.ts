import { describe, expect, it } from 'vitest'
import { extractName } from '../../hooks/useVoiceTurn'
import { buildReadback } from '../../i18n/format'
import { findAmountConflict, parseHeuristic } from './heuristic'

describe('persona-test regressions', () => {
  it('a corrected duration wins ("do din, nahi teen din")', () => {
    expect(parseHeuristic('Roz ka 800 rupaye pakka. Do din ka kaam, nahi teen din ka kaam.', 'hinglish').duration).toMatch(/3/)
  })

  it('a change of mind between two firm amounts is a conflict', () => {
    expect(findAmountConflict('800 rupaye roz pakka. Nahi yaar, 1000 rupaye roz pakka.', 'hinglish')?.map((o) => o.value)).toEqual([800, 1000])
  })

  it('takes the last name when people correct themselves, in any script', () => {
    expect(extractName('Mera naam Babloo hai... arre Raju hai, recording ke liye haan')).toBe('Raju')
    expect(extractName('என் பெயர் முருகன், ரெக்கார்டிங்குக்கு ஆமாம்')).toBe('முருகன்')
    expect(extractName('माझे नाव सुनील, हो')).toBe('सुनील')
  })

  it('reads extras aloud and keeps payment phrases grammatical', () => {
    const text = buildReadback(
      { worker_name: null, employer_name: null, trade: 'Driving', rate_amount: 1800, rate_unit: 'per_day', duration: '6 din', perks: ['Diesel aur toll malik dega'], settlement_day: 'Kaam khatam hone par', raw_transcript: '' },
      'hinglish',
    )
    expect(text).toContain('Diesel aur toll malik dega')
    expect(text).not.toMatch(/par ko/)
  })

  it('recognises trucks and diesel/toll', () => {
    const d = parseHeuristic('Truck ki trip hai, 1800 rupaye roz, 6 din. Diesel aur toll malik dega.', 'hinglish')
    expect(d.trade).toMatch(/Driver|Gaadi/)
    expect(d.perks.join(' ')).toMatch(/kiraya/i)
  })
})
