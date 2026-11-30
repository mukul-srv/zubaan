export function isSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

let voicesReady: Promise<SpeechSynthesisVoice[]> | null = null

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!isSynthesisSupported()) return Promise.resolve([])
  if (voicesReady) return voicesReady
  voicesReady = new Promise((resolve) => {
    const existing = window.speechSynthesis.getVoices()
    if (existing.length > 0) {
      resolve(existing)
      return
    }
    const timer = setTimeout(() => resolve(window.speechSynthesis.getVoices()), 1200)
    window.speechSynthesis.addEventListener(
      'voiceschanged',
      () => {
        clearTimeout(timer)
        resolve(window.speechSynthesis.getVoices())
      },
      { once: true },
    )
  })
  return voicesReady
}

function pickVoice(voices: SpeechSynthesisVoice[], lang: string): SpeechSynthesisVoice | null {
  const exact = voices.filter((v) => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase())
  const prefix = voices.filter((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()))
  const pool = exact.length > 0 ? exact : prefix
  return pool.find((v) => /google|natural|neural/i.test(v.name)) ?? pool[0] ?? null
}

export interface SpeakOptions {
  lang: string
  rate?: number
  signal?: AbortSignal
}

/** Speaks text and resolves when finished (or immediately if synthesis is unavailable). */
export async function speak(text: string, { lang, rate = 0.95, signal }: SpeakOptions): Promise<void> {
  if (!isSynthesisSupported() || !text.trim()) return
  const voices = await loadVoices()
  if (signal?.aborted) return
  const synth = window.speechSynthesis
  synth.cancel()
  await new Promise<void>((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = lang
    utterance.rate = rate
    const voice = pickVoice(voices, lang)
    if (voice) utterance.voice = voice
    const estimatedMs = Math.max(4000, (text.length / Math.max(rate, 0.5)) * 90)
    const watchdog = setTimeout(done, estimatedMs + 4000)
    function done() {
      clearTimeout(watchdog)
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }
    function onAbort() {
      synth.cancel()
      done()
    }
    utterance.onend = done
    utterance.onerror = done
    signal?.addEventListener('abort', onAbort, { once: true })
    synth.speak(utterance)
  })
}

export function cancelSpeech(): void {
  if (isSynthesisSupported()) window.speechSynthesis.cancel()
}
