import { DEFAULT_SETTINGS } from '../../storage/local'
import { chromeEngine, nativeEngine, type UnderstandingEngine } from '../../understanding/engines'
import { extractJsonObject } from '../../understanding/json'
import { schemaErrors } from '../../understanding/schema'
import { parseHeuristic } from '../heuristic'
import { coerceDraft, mergeDrafts } from '../validate'
import type { EvalItem } from './corpus'
import { scoreDrafts, type EvalReport } from './score'

export function aggregate({ overall, fullyCorrect, perField, safety }: EvalReport) {
  return { overall, fullyCorrect, perField, ...safety }
}

/** Compare validated model output and its production rules merge separately. Failed attempts stay in the denominator. */
export function scoreResponses(corpus: readonly EvalItem[], responses: readonly (string | null)[]) {
  if (responses.length !== corpus.length) throw new Error('Response count does not match corpus')
  let failed = 0, invalid = 0
  const rows = corpus.map((item, i) => {
    const { transcript, language } = item
    let raw: unknown = null
    const response = responses[i]
    if (response === null) failed++
    else {
      try { raw = extractJsonObject(response) } catch { /* malformed output */ }
      if (schemaErrors(raw).length) invalid++
    }
    const got = coerceDraft(raw, transcript)
    return { ...item, got, merged: mergeDrafts(got, parseHeuristic(transcript, language)) }
  })
  return {
    failed, invalid,
    validated: aggregate(scoreDrafts(rows)),
    merged: aggregate(scoreDrafts(rows.map(row => ({ ...row, got: row.merged })))),
  }
}

/** Browser/native harness entry point. Never download models, try cloud engines or fall back silently. */
export async function compareLocal(corpus: readonly EvalItem[], engines: readonly UnderstandingEngine[] = [nativeEngine, chromeEngine]) {
  const results = []
  for (const engine of engines) {
    if (engine.location !== 'on-device') throw new Error('Only on-device engines allowed')
    const status = await engine.status(DEFAULT_SETTINGS)
    if (status.status !== 'available') {
      results.push({ ...status, engine: status.engine === 'heuristic' ? 'native' : status.engine })
      continue
    }
    const responses = []
    const latency: number[] = []
    let timedOut = 0
    for (const { transcript, language } of corpus) {
      const signal = AbortSignal.timeout(engine.timeoutMs)
      const start = performance.now()
      try {
        responses.push(await engine.interpret({ transcript, language, settings: DEFAULT_SETTINGS, signal }))
      } catch {
        if (signal.aborted) timedOut++
        responses.push(null)
      } finally {
        latency.push(performance.now() - start)
      }
    }
    latency.sort((a, b) => a - b)
    const percentile = (p: number) => latency[Math.ceil(latency.length * p) - 1] ?? null
    const latencyMs = { attempts: latency.length, p50: percentile(.5), p95: percentile(.95) }
    results.push({ ...status, latencyMs, timedOut, ...scoreResponses(corpus, responses) })
  }
  return results
}
