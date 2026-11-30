import { publicBaseUrl } from '../receipt/code'

/**
 * Natural Indian voices (Sarvam Bulbul; Azure neural for Urdu/Assamese when configured), served by the
 * /api/tts function on the hosted app so the provider key never reaches the browser. Used only when the
 * person keeps "natural Indian voice" on; otherwise, offline, or for an unsupported language the device voice
 * is used. Only the sentence being spoken is sent — never recordings.
 */

interface Health {
  ok: boolean
  languages: string[]
}

let enabled = true
let health: Promise<Health | null> | null = null
const cache = new Map<string, string>()
let current: HTMLAudioElement | null = null

export function setCloudVoiceEnabled(on: boolean): void {
  enabled = on
}

function endpoint(): string | null {
  // Test builds never call the paid voice service.
  if (import.meta.env.VITE_E2E === '1') return null
  if (typeof location !== 'undefined' && /^https?:$/.test(location.protocol) && location.hostname.endsWith('.vercel.app')) {
    return `${location.origin}/api/tts`
  }
  const base = publicBaseUrl()
  return base ? `${base.replace(/#.*$/, '').replace(/\/?$/, '/')}api/tts` : null
}

function checkHealth(): Promise<Health | null> {
  const url = endpoint()
  if (!url) return Promise.resolve(null)
  health ??= fetch(url, { method: 'GET' })
    .then(async (r) => (r.ok ? ((await r.json()) as Health) : null))
    .catch(() => null)
  return health
}

/** True when the hosted voice service is reachable and speaks this BCP-47 language. */
export async function cloudVoiceSupports(lang: string): Promise<boolean> {
  if (!enabled) return false
  const h = await checkHealth()
  return !!h?.ok && h.languages.includes(lang)
}

export function stopCloudVoice(): void {
  current?.pause()
  current = null
}

/**
 * Speaks through the hosted voice. Resolves when playback ends; rejects (so the caller can fall back to the
 * device voice) when the service fails.
 */
export async function speakCloud(text: string, lang: string, rate: number, signal?: AbortSignal): Promise<void> {
  const url = endpoint()
  if (!url) throw new Error('no voice service')
  const pace = Math.min(1.5, Math.max(0.6, rate))
  const key = `${lang}|${pace.toFixed(2)}|${text}`
  let src = cache.get(key)
  if (!src) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, lang, pace }),
      signal,
    })
    if (!res.ok) throw new Error(`voice service ${res.status}`)
    src = URL.createObjectURL(await res.blob())
    cache.set(key, src)
    if (cache.size > 60) {
      const [oldest] = cache.keys()
      URL.revokeObjectURL(cache.get(oldest)!)
      cache.delete(oldest)
    }
  }
  if (signal?.aborted) return
  stopCloudVoice()
  const audio = new Audio(src)
  current = audio
  await new Promise<void>((resolve, reject) => {
    const finish = () => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }
    const onAbort = () => {
      audio.pause()
      finish()
    }
    audio.onended = finish
    audio.onerror = () => reject(new Error('playback failed'))
    signal?.addEventListener('abort', onAbort, { once: true })
    audio.play().catch(reject)
  })
}
