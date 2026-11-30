import type { Language, LlmProvider } from '../../types/pact'

interface ProviderConfig {
  url: string
  model: string
}

const PROVIDERS: Record<Exclude<LlmProvider, 'none'>, ProviderConfig> = {
  groq: { url: 'https://api.groq.com/openai/v1/chat/completions', model: 'llama-3.3-70b-versatile' },
  openai: { url: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' },
}

const LANGUAGE_HINT: Record<Language, string> = {
  hinglish: 'Write string values in romanized Hinglish, e.g. "3 din", "Painting (Putai)", "Shanivar".',
  hindi: 'Write string values in Devanagari Hindi, e.g. "3 दिन", "पुताई", "शनिवार".',
  english: 'Write string values in simple English, e.g. "3 days", "Painting", "Saturday".',
}

function systemPrompt(language: Language): string {
  return [
    'You extract the terms of a verbal work agreement between an informal worker and an employer in India.',
    'The transcript may be Hinglish, Hindi (Devanagari) or English, and may include negotiation; use the FINAL agreed terms.',
    'Return ONLY a JSON object with exactly these keys:',
    '{"worker_name": string|null, "employer_name": string|null, "trade": string|null, "rate_amount": number|null,',
    ' "rate_unit": "per_day"|"per_month"|"fixed_job"|null, "duration": string|null, "perks": string[], "settlement_day": string|null}',
    'Rules: never guess. If a term was not clearly spoken, use null (or [] for perks). Do not convert an advance payment into the wage.',
    'rate_amount is a plain number in rupees. Names must appear in the transcript.',
    LANGUAGE_HINT[language],
  ].join('\n')
}

export class LlmError extends Error {}

export async function extractWithLlm(
  provider: Exclude<LlmProvider, 'none'>,
  apiKey: string,
  transcript: string,
  language: Language,
  signal?: AbortSignal,
): Promise<unknown> {
  const config = PROVIDERS[provider]
  const response = await fetch(config.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: config.model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt(language) },
        { role: 'user', content: `Transcript:\n"""${transcript}"""` },
      ],
    }),
    signal,
  })
  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new LlmError(`${provider} ${response.status}: ${detail.slice(0, 160)}`)
  }
  const data = (await response.json()) as { choices?: { message?: { content?: string } }[] }
  const content = data.choices?.[0]?.message?.content
  if (!content) throw new LlmError(`${provider} returned an empty response`)
  try {
    return JSON.parse(content) as unknown
  } catch {
    throw new LlmError(`${provider} returned invalid JSON`)
  }
}
