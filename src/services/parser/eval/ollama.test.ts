import { expect, test } from 'vitest'
import { buildInstructions, buildUserPrompt, INTERPRETATION_SCHEMA } from '../../understanding/prompt'
import { scoreResponses } from './compare'
import { HOLDOUT } from './corpus.holdout'

// Opt in with OLLAMA_HOLDOUT=1 and run only this test. No downloads or cloud fallback.
test.runIf(process.env.OLLAMA_HOLDOUT === '1')('Ollama fictional holdout (aggregates only)', async () => {
  const model = 'qwen2.5:7b-instruct'
  const responses: (string | null)[] = []
  const latency: number[] = []
  let timedOut = 0
  for (const { transcript, language } of HOLDOUT) {
    const signal = AbortSignal.timeout(90_000)
    const start = performance.now()
    try {
      const result = await fetch('http://127.0.0.1:11434/api/chat', {
        method: 'POST', redirect: 'error', signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model, stream: false, format: INTERPRETATION_SCHEMA,
          options: { temperature: 0, seed: 42, num_ctx: 2048 },
          messages: [
            { role: 'system', content: buildInstructions(language) },
            { role: 'user', content: buildUserPrompt(transcript, { compact: true }) },
          ],
        }),
      })
      const body = result.ok ? await result.json() : null
      responses.push(typeof body?.message?.content === 'string' ? body.message.content : null)
    } catch {
      if (signal.aborted) timedOut++
      responses.push(null)
    }
    latency.push(performance.now() - start)
  }
  latency.sort((a, b) => a - b)
  const percentile = (p: number) => Math.round(latency[Math.ceil(latency.length * p) - 1])
  const latencyMs = { attempts: latency.length, p50: percentile(.5), p95: percentile(.95) }
  const scores = scoreResponses(HOLDOUT, responses)
  console.log(JSON.stringify({ model, latencyMs, timedOut, ...scores }))
  expect(scores.failed).toBe(0)
}, 95_000 * HOLDOUT.length)
