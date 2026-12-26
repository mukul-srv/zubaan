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

/**
 * Browsers (Safari above all) refuse audio until the person has tapped the page, and Safari also refuses
 * play() that starts after a network fetch. So one audio element is reused for everything and "unlocked" with
 * a silent clip on the first tap; anything that was blocked before that tap is replayed right after it.
 */
const SILENT_WAV = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='
let player: HTMLAudioElement | null = null
let unlocked = false
let pending: (() => void) | null = null

function getPlayer(): HTMLAudioElement {
  player ??= new Audio()
  return player
}

if (typeof window !== 'undefined') {
  const unlock = () => {
    if (!unlocked) {
      unlocked = true
      const audio = getPlayer()
      audio.src = SILENT_WAV
      void audio.play().catch(() => undefined)
      // Safari also needs one (empty) utterance inside a tap before speechSynthesis will talk.
      if ('speechSynthesis' in window) window.speechSynthesis.speak(new SpeechSynthesisUtterance(''))
    }
    const replay = pending
    pending = null
    if (replay) setTimeout(replay, 50)
  }
  window.addEventListener('pointerdown', unlock, { capture: true })
  window.addEventListener('keydown', unlock, { capture: true })
}

/** Remember the last blocked sentence so the first tap plays it. */
export function replayOnFirstTap(fn: () => void): void {
  pending = fn
}

export function audioUnlocked(): boolean {
  return unlocked
}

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
  // The function is always at the site root, but the app itself is served under /app on the hosted site.
  return base ? new URL('/api/tts', base).href : null
}

function checkHealth(): Promise<Health | null> {
  const url = endpoint()
  if (!url) return Promise.resolve(null)
  health ??= fetch(url, { method: 'GET', cache: 'no-store' })
    .then(async (r) => (r.ok ? ((await r.json()) as Health) : null))
    .catch(() => null)
  return health
}

/** True when this build can reach a natural-voice service at all (self-hosted copies usually cannot). */
export async function cloudVoiceAvailable(): Promise<boolean> {
  const h = await checkHealth()
  return !!h?.ok && h.languages.length > 0
}

/** True when the hosted voice service is reachable and speaks this BCP-47 language. */
export async function cloudVoiceSupports(lang: string): Promise<boolean> {
  if (!enabled) return false
  const h = await checkHealth()
  return !!h?.ok && h.languages.includes(lang)
}

/** Pauses the natural voice mid-sentence; false when it is not the one talking. */
export function pauseCloudVoice(): boolean {
  if (!current || current.paused) return false
  current.pause()
  return true
}

/** Carries on after pauseCloudVoice(); false when there is nothing paused to resume. */
export function resumeCloudVoice(): boolean {
  if (!current || !current.paused || current.ended) return false
  void current.play().catch(() => undefined)
  return true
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
  const audio = getPlayer()
  audio.src = src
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
