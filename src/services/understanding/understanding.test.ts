import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../storage/local'
import type { AppSettings, ParserEngine } from '../../types/pact'
import type { UnderstandingEngine } from './engines'
import { understandTranscript } from './index'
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
