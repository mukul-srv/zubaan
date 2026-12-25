import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { UnderstandingEngine } from '../../understanding/engines'
import { CHALLENGE } from './challenge'
import { HOLDOUT } from './corpus.holdout'
import { aggregate, compareLocal, scoreResponses } from './compare'
import { CORPUS } from './corpus'
import { scoreCorpus } from './score'

const sets = { CORPUS, CHALLENGE, HOLDOUT }
const set = process.env.EVAL_SET ?? 'CORPUS'
if (!Object.hasOwn(sets, set)) throw new Error('Unknown comparison set')
const items = sets[set as keyof typeof sets]
const inputSha256 = createHash('sha256').update(JSON.stringify(items.map(({ language, transcript }) => [language, transcript]))).digest('hex')

function replay(path: string) {
  let data
  try { data = JSON.parse(readFileSync(path, 'utf8')) } catch { throw new Error('Cannot read replay JSON') }
  if (data?.inputSha256 !== inputSha256 || typeof data.engine !== 'string' || !Array.isArray(data.responses) ||
      !data.responses.every((r: unknown) => r === null || typeof r === 'string')) throw new Error('Invalid replay or different inputs')
  return { engine: data.engine, ...scoreResponses(items, data.responses) }
}

it('keeps unavailable and failed local engines distinct and never calls cloud', async () => {
  const engine: UnderstandingEngine = {
    location: 'on-device', timeoutMs: 1000,
    status: async () => ({ engine: 'chrome-ai', status: 'available' }),
    interpret: async () => { throw new Error() },
  }
  const sample = CORPUS.slice(0, 2)
  const [result, unavailable] = await compareLocal(sample, [engine, {
    ...engine, status: async () => ({ engine: 'heuristic', status: 'unavailable' }),
  }])
  expect(unavailable).toEqual({ engine: 'native', status: 'unavailable' })
  expect(result).toMatchObject({
    failed: 2, timedOut: 0, latencyMs: { attempts: 2, p95: expect.any(Number) },
    validated: { pairCoverage: { count: 0, total: 2 }, overall: { total: 16 }, fullyCorrect: { total: 2 } },
    merged: aggregate(scoreCorpus(sample)),
  })
  await expect(compareLocal(sample, [{ ...engine, location: 'cloud' }])).rejects.toThrow('Only on-device')
  expect(scoreResponses(sample, ['bad', '{}']).invalid).toBe(2)
  expect(() => scoreResponses(sample, [])).toThrow('count')
})

it('protects challenge accuracy and safety without rewarding wage abstention', () => {
  const { overall, fullyCorrect, safety, schemaInvalid } = scoreCorpus(CHALLENGE)
  expect(fullyCorrect.total).toBe(540)
  expect(overall.correct).toBeGreaterThanOrEqual(3387)
  expect(fullyCorrect.correct).toBeGreaterThanOrEqual(72)
  expect(schemaInvalid).toBe(0)
  expect(safety.critical.count).toBeLessThanOrEqual(109)
  expect(safety.wrongAmount.count).toBeLessThanOrEqual(53)
  expect(safety.wrongUnit.count).toBeLessThanOrEqual(10)
  expect(safety.wrongParty.count).toBeLessThanOrEqual(50)
  expect(safety.pairRecall.count).toBeGreaterThanOrEqual(418)
})

if (process.env.EVAL_REPLAYS) {
  const paths: string[] = JSON.parse(process.env.EVAL_REPLAYS)
  it('compares identical ordered inputs without cloud calls', async () => {
    const heuristic = aggregate(scoreCorpus(items))
    const local = await compareLocal(items)
    const report = { corpus: set, inputSha256, heuristic, local, replays: paths.map(replay) }
    // Challenge variants share templates, so independent-trial intervals do not apply.
    process.stdout.write(JSON.stringify(report, (key, value) => set === 'CHALLENGE' && key === 'ci95' ? undefined : value) + '\n')
  })
}
