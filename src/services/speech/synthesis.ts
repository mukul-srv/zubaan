import { hinglishToSpoken } from '../../i18n/spoken'
import { audioUnlocked, cloudVoiceSupports, replayOnFirstTap, speakCloud, stopCloudVoice } from './cloudVoice'
/** Native shells can provide their own text-to-speech (Android WebView lacks speechSynthesis). */
export interface SynthesisAdapter {
  speak: (text: string, lang: string, rate: number) => Promise<void>
  stop: () => Promise<void>
}

let adapter: SynthesisAdapter | null = null

export function setSynthesisAdapter(next: SynthesisAdapter): void {
  adapter = next
}

function hasWebSynthesis(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
}

export function isSynthesisSupported(): boolean {
  return adapter !== null || hasWebSynthesis()
}

let voicesReady: Promise<SpeechSynthesisVoice[]> | null = null

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  if (!hasWebSynthesis()) return Promise.resolve([])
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

/** Higher is better: natural/neural voices first, robotic "compact"/eSpeak voices last. */
function voiceScore(v: Pick<SpeechSynthesisVoice, 'name' | 'localService'>): number {
  let score = 0
  if (/natural|neural|online|premium|enhanced|wavenet/i.test(v.name)) score += 40
  if (/google/i.test(v.name)) score += 25
  if (/swara|neerja|madhur|kalpana|heera|lekha|rishi|aditi|kajal|pallavi|shruti|sapna|sobhana|aarohi|dhwani|tanishaa/i.test(v.name)) score += 15
  if (v.localService) score += 2
  if (/compact|espeak|robot|novelty/i.test(v.name)) score -= 50
  return score
}

/**
 * Best voice for an Indian locale. Never falls back across regions for Indian text (an American English voice
 * reading Hindi or Tamil is worse than silence): Indian English may fall back to another English voice only
 * as a last resort, other languages only to their own language.
 */
export function pickVoice<T extends Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService'>>(voices: T[], lang: string): T | null {
  const norm = (v: Pick<SpeechSynthesisVoice, 'lang'>) => v.lang.replace('_', '-').toLowerCase()
  const target = lang.toLowerCase()
  const base = target.slice(0, 2)
  const exact = voices.filter((v) => norm(v) === target)
  const sameLanguage = voices.filter((v) => norm(v).startsWith(`${base}-`) || norm(v) === base)
  const indianEnglish = base === 'en' ? sameLanguage.filter((v) => /-in$/.test(norm(v))) : []
  const pool = exact.length ? exact : indianEnglish.length ? indianEnglish : base === 'en' ? sameLanguage : sameLanguage.filter((v) => /-in$/.test(norm(v)) || norm(v) === base)
  return [...pool].sort((x, y) => voiceScore(y) - voiceScore(x))[0] ?? null
}

/** Indian voices sound calmer slightly slower; Hindi voices get Devanagari text (see i18n/spoken.ts). */
function prepare(text: string, lang: string): string {
  return lang.toLowerCase().startsWith('hi') ? hinglishToSpoken(text) : text
}

export interface SpeakOptions {
  lang: string
  rate?: number
  signal?: AbortSignal
}

let generation = 0
let tail: Promise<void> = Promise.resolve()

/**
 * Speaks text and resolves when finished (or immediately if synthesis is unavailable). Sentences queue: a new one
 * waits for the one playing ("Karigar ne haan kaha" is heard before the hand-over to the employer). cancelSpeech()
 * stops the current sentence and drops everything queued.
 */
export function speak(rawText: string, options: SpeakOptions): Promise<void> {
  const gen = generation
  const run = tail.then(() => (gen === generation && !options.signal?.aborted ? speakNow(rawText, options) : undefined))
  tail = run.catch(() => undefined)
  return run
}

async function speakNow(rawText: string, { lang, rate = 0.95, signal }: SpeakOptions): Promise<void> {
  // Symbols are for the eye; a voice would read "check mark" or stumble.
  const cleaned = rawText.replace(/[✓✔✗⚠↔•]/g, ' ').replace(/\s+/g, ' ')
  if (!cleaned.trim()) return
  const text = prepare(cleaned, lang)
  // Natural Indian voice from the hosted service first; any failure falls back to the device voice below.
  if (await cloudVoiceSupports(lang)) {
    try {
      await speakCloud(text, lang, rate, signal)
      return
    } catch (error) {
      // Blocked because nobody has tapped the page yet: play it on the first tap instead of going silent.
      if (error instanceof DOMException && error.name === 'NotAllowedError' && !audioUnlocked()) {
        replayOnFirstTap(() => void speakCloud(text, lang, rate).catch(() => undefined))
        return
      }
      // offline or service error: use the device voice
    }
  }
  if (signal?.aborted) return
  if (adapter) {
    const native = adapter
    if (signal?.aborted) return
    const onAbort = () => void native.stop()
    signal?.addEventListener('abort', onAbort, { once: true })
    await native.speak(text, lang, rate).catch(() => undefined)
    signal?.removeEventListener('abort', onAbort)
    return
  }
  if (!hasWebSynthesis()) return
  if (!audioUnlocked()) {
    // Device speech is also blocked before the first tap (silently): queue it for that tap.
    replayOnFirstTap(() => void speakNow(rawText, { lang, rate }))
    return
  }
  const voices = await loadVoices()
  if (signal?.aborted) return
  const synth = window.speechSynthesis
  synth.cancel()
  await new Promise<void>((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = lang
    utterance.rate = rate
    const voice = pickVoice(voices, lang)
    if (!voice) {
      // No genuine voice for this language on the device. Letting the browser pick its default (often a British
      // or American English voice) would mangle every word, so stay silent; the text is always on screen.
      resolve()
      return
    }
    utterance.voice = voice
    utterance.pitch = 1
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
  generation++
  stopCloudVoice()
  if (adapter) void adapter.stop().catch(() => undefined)
  else if (hasWebSynthesis()) window.speechSynthesis.cancel()
}
