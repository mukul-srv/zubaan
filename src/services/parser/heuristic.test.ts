import { describe, expect, it } from 'vitest'
import { findPreset } from '../../data/presets'
import { findNumbers, normalizeForParsing, transliterate } from '../../lib/hindi'
import { ambiguousTerms, parseHeuristic } from './heuristic'

describe('ambiguousTerms', () => {
  it.each(['₹800 per day not final', '800 roz final nahi', '८०० रुपये पक्का नहीं है', 'not yet confirmed ₹800 per day'])('requires wage confirmation: %s', (text) => {
    expect(ambiguousTerms(text).rate_amount).toBe(true)
  })

  it.each(['1st of every month or 5th of every month', '1st or 5th of every month', '1 tareekh ya 5 tareekh', 'हर महीने की १ या ५ तारीख'])('requires settlement review: %s', (text) => {
    expect(ambiguousTerms(text).settlement_day).toBe(true)
  })

  it('does not flag a repeated date or an unrelated negation in another sentence', () => {
    expect(ambiguousTerms('₹800 per day final. No tea. Pay 1 tareekh, 1 tareekh.')).toMatchObject({ rate_amount: false, settlement_day: false })
  })
})

describe('speaker and payment context', () => {
  it('prioritizes the second speaker’s hiring statement over a nearby trade', () => {
    expect(parseHeuristic('I’m Tara. I’m Neha, I will hire a painter.', 'english')).toMatchObject({ worker_name: 'Tara', employer_name: 'Neha' })
  })

  it('does not assign a full name and its short form to opposite parties', () => {
    expect(parseHeuristic('I am Ravi Kumar, a plumber.', 'english')).toMatchObject({ worker_name: 'Ravi Kumar', employer_name: null })
  })

  it('recognizes lowercase speaker introductions', () => {
    expect(parseHeuristic('this is nisha, I need a plumber.', 'english').employer_name).toBe('Nisha')
  })

  it('distinguishes a start day from payday without suppressing review', () => {
    const text = 'Work starts Monday. Payment on Friday.'
    expect(parseHeuristic(text, 'english').settlement_day).toBe('Friday')
    expect(ambiguousTerms(text).settlement_day).toBe(true)
    expect(parseHeuristic('Work starts Monday.', 'english').settlement_day).toBeNull()
  })
})

describe('hindi utilities', () => {
  it('transliterates Devanagari with schwa deletion', () => {
    expect(transliterate('दिन')).toBe('din')
    expect(transliterate('रुपये')).toBe('rupaye')
    expect(normalizeForParsing('रोज़ का ₹800')).toBe('roj ka rs 800')
  })

  it('reads spoken numbers', () => {
    const values = (s: string) => findNumbers(normalizeForParsing(s)).map((n) => n.value)
    expect(values('saadhe paanch hazaar')).toEqual([5500])
    expect(values('aath sau rupaye')).toEqual([800])
    expect(values('dedh hazaar')).toEqual([1500])
    expect(values('5 hazaar')).toEqual([5000])
    expect(values('do kamron ki putai')).toEqual([])
    expect(values('do din')).toEqual([2])
    expect(values('saath mein chai')).toEqual([])
  })
})

describe('parseHeuristic — painting', () => {
  const expected = { rate_amount: 800, rate_unit: 'per_day' }
  it('hinglish', () => {
    const d = parseHeuristic(findPreset('painting').transcripts.hinglish, 'hinglish')
    expect(d).toMatchObject({
      ...expected,
      worker_name: 'Ramesh',
      employer_name: 'Sharma',
      trade: 'Painting (Putai)',
      duration: '3 din',
      settlement_day: 'Shanivar',
    })
    expect(d.perks).toEqual(expect.arrayContaining(['Chai-nashta', 'Saamaan employer dega']))
  })
  it('hindi', () => {
    const d = parseHeuristic(findPreset('painting').transcripts.hindi, 'hindi')
    expect(d).toMatchObject({
      ...expected,
      worker_name: 'रमेश',
      employer_name: 'शर्मा',
      trade: 'पुताई (पेंटिंग)',
      duration: '3 दिन',
      settlement_day: 'शनिवार',
    })
    expect(d.perks).toEqual(expect.arrayContaining(['चाय-नाश्ता', 'सामान मालिक देगा']))
  })
  it('english', () => {
    const d = parseHeuristic(findPreset('painting').transcripts.english, 'english')
    expect(d).toMatchObject({
      ...expected,
      worker_name: 'Ramesh',
      employer_name: 'Sharma',
      trade: 'Painting',
      duration: '3 days',
      settlement_day: 'Saturday',
    })
    expect(d.perks).toEqual(expect.arrayContaining(['Tea & breakfast', 'Materials by employer']))
  })
})

describe('parseHeuristic — monthly cook', () => {
  const expected = { rate_amount: 5500, rate_unit: 'per_month' }
  it('hinglish', () => {
    const d = parseHeuristic(findPreset('cook').transcripts.hinglish, 'hinglish')
    expect(d).toMatchObject({
      ...expected,
      worker_name: 'Sunita',
      employer_name: 'Mrs. Mehta',
      trade: 'Khana Banana (Cook)',
      duration: 'Lagatar (mahina-dar-mahina)',
      settlement_day: 'Har mahine ki 1 tareekh',
    })
    expect(d.perks).toEqual(expect.arrayContaining(['Chai-nashta', '2 chhutti / mahina']))
  })
  it('hindi', () => {
    const d = parseHeuristic(findPreset('cook').transcripts.hindi, 'hindi')
    expect(d).toMatchObject({
      ...expected,
      worker_name: 'सुनीता',
      employer_name: 'मिसेज़ मेहता',
      trade: 'खाना बनाना (रसोइया)',
      settlement_day: 'हर महीने की 1 तारीख',
    })
    expect(d.perks).toEqual(expect.arrayContaining(['चाय-नाश्ता', '2 छुट्टी / महीना']))
  })
  it('english', () => {
    const d = parseHeuristic(findPreset('cook').transcripts.english, 'english')
    expect(d).toMatchObject({
      ...expected,
      worker_name: 'Sunita',
      employer_name: 'Mrs. Mehta',
      trade: 'Cooking',
      duration: 'Ongoing (month-to-month)',
      settlement_day: '1st of every month',
    })
    expect(d.perks).toEqual(expect.arrayContaining(['Tea & breakfast', '2 days off / month']))
  })
})

describe('parseHeuristic — carpentry (no settlement day spoken)', () => {
  for (const language of ['hinglish', 'hindi', 'english'] as const) {
    it(language, () => {
      const d = parseHeuristic(findPreset('carpentry').transcripts[language], language)
      expect(d.rate_amount).toBe(11000)
      expect(d.rate_unit).toBe('fixed_job')
      expect(d.settlement_day).toBeNull()
      expect(d.employer_name).toBeNull()
      expect(d.worker_name).toMatch(/Imran|इमरान/)
      expect(d.duration).toMatch(/^2 /)
    })
  }
})

describe('names', () => {
  it('assigns a self-introduced worker even when an employer cue precedes the intro', () => {
    const d = parseHeuristic(
      'Bhaiya mera naam Verma hai, mujhe bathroom ki safai karwani hai. Main Raju hoon, safai ka kaam karta hoon.',
      'hinglish',
    )
    expect(d.worker_name).toBe('Raju')
    expect(d.employer_name).toBe('Verma')
  })
})

describe('guardrails', () => {
  it('never invents a wage or duration', () => {
    const d = parseHeuristic('Bhaiya kal se painting ka kaam shuru karna hai, baaki baad mein baat karte hain.', 'hinglish')
    expect(d.rate_amount).toBeNull()
    expect(d.rate_unit).toBeNull()
    expect(d.duration).toBeNull()
    expect(d.settlement_day).toBeNull()
    expect(d.trade).toBe('Painting (Putai)')
  })

  it('does not treat an advance as the wage', () => {
    const d = parseHeuristic('700 rupaye roz pakka, aur advance 2000 rupaye abhi de dunga. 5 din ka kaam hai.', 'hinglish')
    expect(d.rate_amount).toBe(700)
    expect(d.perks).toContain('Advance ₹2,000')
    expect(d.duration).toBe('5 din')
  })

  it('does not let a nearby unit turn a count into the wage', () => {
    expect(parseHeuristic('800 per day for 100 days', 'english')).toMatchObject({ rate_amount: 800, rate_unit: 'per_day' })
    expect(parseHeuristic('100 rooms total', 'english')).toMatchObject({ rate_amount: null, rate_unit: null })
  })

  it('ignores explicitly rejected alternatives and their units', () => {
    expect(parseHeuristic('Monthly 9000 not 800 per day', 'english')).toMatchObject({ rate_amount: 9000, rate_unit: 'per_month' })
    expect(parseHeuristic('800 roz, 700 nahi', 'hinglish')).toMatchObject({ rate_amount: 800, rate_unit: 'per_day' })
    expect(parseHeuristic('9000 final not 800 per day', 'english')).toMatchObject({ rate_amount: 9000, rate_unit: null })
    expect(parseHeuristic('Not ₹900 per day', 'english')).toMatchObject({ rate_amount: null, rate_unit: null })
  })

  it('respects negated perks', () => {
    const d = parseHeuristic('600 roz milega, khana nahi milega, 2 din ka kaam.', 'hinglish')
    expect(d.perks).not.toContain('Khana milega')
  })

  it('returns empty draft for blank speech', () => {
    const d = parseHeuristic('   ', 'hinglish')
    expect(d).toMatchObject({ trade: null, rate_amount: null, duration: null, perks: [] })
  })
})

describe('Hindi replies are never names', () => {
  it('does not take "नहीं साहब" as the employer', () => {
    const d = parseHeuristic('मेरा नाम रमेश है। नहीं साहब, आठ सौ से कम नहीं। ठीक है आठ सौ रोज़ पक्का, पाँच दिन।', 'hindi')
    expect(d.employer_name).not.toBe('नहीं')
    expect(d.rate_amount).toBe(800)
  })
})
