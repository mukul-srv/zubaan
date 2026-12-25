import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { UnderstandingEngine } from '../../understanding/engines'
import { compareLocal, scoreResponses } from './compare'
import { CORPUS } from './corpus'
import { scoreCorpus } from './score'

const inputSha256 = createHash('sha256').update(JSON.stringify(CORPUS.map(({ language, transcript }) => [language, transcript]))).digest('hex')

function replay(path: string) {
  let data
  try { data = JSON.parse(readFileSync(path, 'utf8')) } catch { throw new Error('Cannot read replay JSON') }
  if (data?.inputSha256 !== inputSha256 || typeof data.engine !== 'string' || !Array.isArray(data.responses) ||
      !data.responses.every((r: unknown) => r === null || typeof r === 'string')) throw new Error('Invalid replay or different inputs')
  return { engine: data.engine, ...scoreResponses(CORPUS, data.responses) }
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
  expect(result).toMatchObject({ failed: 2, validated: { pairCoverage: { count: 0, total: 2 } } })
  await expect(compareLocal(sample, [{ ...engine, location: 'cloud' }])).rejects.toThrow('Only on-device')
  expect(scoreResponses(sample, ['bad', '{}']).invalid).toBe(2)
  expect(() => scoreResponses(sample, [])).toThrow('count')
})

if (process.env.EVAL_REPLAYS) {
  const paths: string[] = JSON.parse(process.env.EVAL_REPLAYS)
  it('compares identical ordered development inputs without cloud calls', async () => {
    const heuristic = scoreCorpus(CORPUS).safety
    const local = await compareLocal(CORPUS)
    process.stdout.write(JSON.stringify({ corpus: 'CORPUS', inputSha256, heuristic, local, replays: paths.map(replay) }) + '\n')
  })
}
