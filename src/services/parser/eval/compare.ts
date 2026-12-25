import { DEFAULT_SETTINGS } from '../../storage/local'
import { chromeEngine, nativeEngine, type UnderstandingEngine } from '../../understanding/engines'
import { extractJsonObject } from '../../understanding/json'
import { schemaErrors } from '../../understanding/schema'
import { parseHeuristic } from '../heuristic'
import { coerceDraft, mergeDrafts } from '../validate'
import type { EvalItem } from './corpus'
import { safetyMetrics } from './metrics'

/** Compare validated model output and its production rules merge separately. Failed attempts stay in the denominator. */
export function scoreResponses(corpus: readonly EvalItem[], responses: readonly (string | null)[]) {
  if (responses.length !== corpus.length) throw new Error('Response count does not match corpus')
  let failed = 0, invalid = 0
  const rows = corpus.map(({ expected, transcript, language }, i) => {
    let raw: unknown = null
    const response = responses[i]
    if (response === null) failed++
    else {
      try { raw = extractJsonObject(response) } catch { /* malformed output */ }
      if (schemaErrors(raw).length) invalid++
    }
    const got = coerceDraft(raw, transcript)
    return { expected, got, merged: mergeDrafts(got, parseHeuristic(transcript, language)) }
  })
  return { failed, invalid, validated: safetyMetrics(rows), merged: safetyMetrics(rows.map(({ expected, merged }) => ({ expected, got: merged }))) }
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
    for (const { transcript, language } of corpus) {
      try {
        responses.push(await engine.interpret({ transcript, language, settings: DEFAULT_SETTINGS, signal: AbortSignal.timeout(engine.timeoutMs) }))
      } catch {
        responses.push(null)
      }
    }
    results.push({ ...status, ...scoreResponses(corpus, responses) })
  }
  return results
}
