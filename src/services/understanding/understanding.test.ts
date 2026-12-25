import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../storage/local'
import type { AppSettings, ParserEngine } from '../../types/pact'
import type { UnderstandingEngine } from './engines'
import { understandTranscript, type EngineTrace } from './index'
import { extractJsonObject } from './json'
import { buildUserPrompt, fitTranscript } from './prompt'

const settings: AppSettings = { ...DEFAULT_SETTINGS }

const TRANSCRIPT =
  'Bhaiya mera naam Verma hai, ghar ki putai karwani hai. Main Raju hoon, painter hoon. ' +
  'Pehle hafte 700 rupaye roz, uske baad 800 rupaye roz. Do hafte ka kaam hai. Hisaab har Shanivar ko. Theek hai, pakka.'

function fakeEngine(engine: ParserEngine, reply: string | Error, available = true): UnderstandingEngine {
  return {
    location: 'on-device',
    timeoutMs: 1000,
    status: async () => ({ engine, status: available ? 'available' : 'unavailable' }),
    interpret: async () => {
      if (reply instanceof Error) throw reply
      return reply
    },
  }
}

const AI_REPLY = JSON.stringify({
  worker_name: 'Raju',
  employer_name: 'Verma',
  trade: 'Painting (Putai)',
  rate_amount: 800,
  rate_unit: 'per_day',
  duration: '2 hafte',
  perks: [],
  settlement_day: 'Har Shanivar',
  summary: 'Raju 2 hafte Verma ji ke ghar putai karega, pehle hafte 700 aur phir 800 roz.',
  conditions: ['Pehle hafte 700 rupaye roz, phir 800 rupaye roz'],
  unclear_points: ['Paint ka saamaan kaun dega, yeh tay nahi hua'],
})

describe('understandTranscript', () => {
  it('retains disagreement with the rules instead of treating model guesses as confirmed', async () => {
    const answer = JSON.stringify({ rate_amount: 500, rate_unit: 'per_month', settlement_day: 'Sunday' })
    const result = await understandTranscript('800 rupees per day final. Advance 500. Payment on Friday.', settings, [fakeEngine('gemini-nano', answer)])
    expect(result.evidence).toMatchObject({
      rate_amount: { source: 'model', pending: true, alternative: 800 },
      rate_unit: { source: 'model', pending: true, alternative: 'per_day' },
      settlement_day: { source: 'model', pending: true },
    })
  })

  it('marks unagreed offers, mixed bases and ambiguous weekdays offline', async () => {
    const result = await understandTranscript('800 per day or per month? Payment Friday or Sunday.', settings, [])
    expect(result.evidence).toMatchObject({
      rate_amount: { source: 'rules', pending: true },
      rate_unit: { source: 'rules', pending: true },
      settlement_day: { source: 'rules', pending: true },
    })
  })

  it('uses the first available AI engine and keeps its insights', async () => {
    const outcome = await understandTranscript(TRANSCRIPT, settings, [
      fakeEngine('gemini-nano', 'unused', false),
      fakeEngine('apple-intelligence', AI_REPLY),
    ])
    expect(outcome.engine).toBe('apple-intelligence')
    expect(outcome.tier).toBe('ai')
    expect(outcome.draft.rate_amount).toBe(800)
    expect(outcome.draft.duration).toBe('2 hafte')
    expect(outcome.insights.conditions).toHaveLength(1)
    expect(outcome.insights.unclear[0]).toMatch(/saamaan/)
    expect(outcome.insights.summary).toMatch(/Raju/)
  })

  it('drops invented numbers and names from the AI answer', async () => {
    const lying = JSON.stringify({
      ...JSON.parse(AI_REPLY),
      rate_amount: 950,
      employer_name: 'Kapoor',
      summary: 'Raju ko 950 roz milenge.',
      conditions: ['Diwali par 5000 bonus'],
    })
    const outcome = await understandTranscript(TRANSCRIPT, settings, [fakeEngine('gemini-nano', lying)])
    expect(outcome.draft.rate_amount).not.toBe(950)
    expect(outcome.draft.employer_name).toBe('Verma')
    expect(outcome.insights.summary).toBeNull()
    expect(outcome.insights.conditions).toEqual([])
  })

  it('falls through to the next engine when one fails, then to basic rules', async () => {
    const outcome = await understandTranscript(TRANSCRIPT, settings, [
      fakeEngine('gemini-nano', new Error('boom')),
      fakeEngine('chrome-ai', 'Sure! Here is the deal: no json'),
    ])
    expect(outcome.tier).toBe('basic')
    expect(outcome.engine).toBe('heuristic')
    expect(outcome.warning).toMatch(/basic extraction/)
    expect(outcome.draft.trade).toBe('Painting (Putai)')
  })

  it('reports basic tier without a warning when no engine is available', async () => {
    const outcome = await understandTranscript(TRANSCRIPT, settings, [fakeEngine('gemini-nano', 'x', false)])
    expect(outcome).toMatchObject({ tier: 'basic', warning: null })
  })

  it('respects basic mode', async () => {
    const outcome = await understandTranscript(TRANSCRIPT, { ...settings, understandingMode: 'basic' }, [
      fakeEngine('gemini-nano', AI_REPLY),
    ])
    expect(outcome.engine).toBe('heuristic')
  })
})

describe('understandTranscript trace and retry', () => {
  /** Engine that answers from a script, one entry per call. */
  function scripted(engine: ParserEngine, replies: (string | Error)[], timeoutMs = 1000): UnderstandingEngine & { calls: number } {
    const e = {
      calls: 0,
      location: 'on-device' as const,
      timeoutMs,
      status: async () => ({ engine, status: 'available' as const }),
      interpret: async () => {
        const r = replies[Math.min(e.calls++, replies.length - 1)]
        if (r instanceof Error) throw r
        return r
      },
    }
    return e
  }
  const run = (engines: UnderstandingEngine[]) => {
    const events: EngineTrace[] = []
    return understandTranscript(TRANSCRIPT, settings, engines, (e) => events.push(e)).then((outcome) => ({ outcome, events }))
  }

  it('retries once and succeeds on the second attempt', async () => {
    const engine = scripted('gemini-nano', ['no json', AI_REPLY])
    const { outcome, events } = await run([engine])
    expect(outcome.tier).toBe('ai')
    expect(engine.calls).toBe(2)
    expect(events.map((e) => (e.type === 'attempt' ? [e.attempt, e.ok, e.error] : e.type))).toEqual([
      [1, false, 'gave an unreadable answer'],
      [2, true, undefined],
    ])
  })

  it('traces a fallback to the next engine, then to the rules parser', async () => {
    const a = scripted('gemini-nano', [new Error('boom')])
    const b = scripted('chrome-ai', [new Error('boom')])
    const { outcome, events } = await run([a, b])
    expect(outcome.engine).toBe('heuristic')
    expect(a.calls).toBe(2)
    expect(b.calls).toBe(2)
    const fallbacks = events.filter((e) => e.type === 'fallback')
    expect(fallbacks).toEqual([
      { type: 'fallback', from: 'gemini-nano', to: 'chrome-ai' },
      { type: 'fallback', from: 'chrome-ai', to: 'heuristic' },
    ])
  })

  it('does not retry after a timeout', async () => {
    const hang: UnderstandingEngine & { calls: number } = {
      calls: 0,
      location: 'on-device',
      timeoutMs: 20,
      status: async () => ({ engine: 'gemini-nano', status: 'available' }),
      interpret: ({ signal }) => {
        hang.calls++
        return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted'))))
      },
    }
    const { events } = await run([hang])
    expect(hang.calls).toBe(1)
    expect(events[0]).toMatchObject({ type: 'attempt', ok: false, error: 'timed out' })
  })

  it('emits no events without engines or in basic mode', async () => {
    const { events } = await run([])
    expect(events).toEqual([])
  })
})

describe('model output handling', () => {
  it('extracts JSON wrapped in prose and code fences', () => {
    const text = 'Here you go:\n```json\n{"rate_amount": 800, "perks": ["chai",],}\n```\nHope this helps!'
    expect(extractJsonObject(text)).toEqual({ rate_amount: 800, perks: ['chai'] })
  })

  it('throws on output without JSON', () => {
    expect(() => extractJsonObject('no idea')).toThrow(SyntaxError)
  })
})

describe('prompts', () => {
  it('romanizes Devanagari for compact on-device prompts', () => {
    const prompt = buildUserPrompt('तीन दिन का काम, 800 रुपये रोज़', { compact: true })
    expect(prompt).toContain('teen din')
    expect(prompt).not.toMatch(/[ऀ-ॿ]/)
  })

  it('keeps both scripts for cloud prompts', () => {
    const prompt = buildUserPrompt('तीन दिन का काम', { compact: false })
    expect(prompt).toMatch(/[ऀ-ॿ]/)
    expect(prompt).toContain('teen din')
  })

  it('trims long conversations to the opening and the final terms', () => {
    const long = `${'intro '.repeat(400)}${'middle '.repeat(3000)}FINAL 800 PAKKA`
    const fitted = fitTranscript(long)
    expect(fitted.length).toBeLessThan(8100)
    expect(fitted.startsWith('intro')).toBe(true)
    expect(fitted.endsWith('FINAL 800 PAKKA')).toBe(true)
  })
})
