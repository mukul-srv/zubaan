import { hinglishToSpoken } from '../../i18n/spoken'
import { inUserGesture, isEmbedded } from '../../platform/embed'
import { audioUnlocked, cloudVoiceSupports, pauseCloudVoice, replayOnFirstTap, resumeCloudVoice, speakCloud, stopCloudVoice } from './cloudVoice'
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
  // Framed in the landing page: never speak on our own. Remember what this screen would say for the play button.
  if (isEmbedded() && !replaying && !inUserGesture()) {
    remember(rawText, options)
    return Promise.resolve()
  }
  const gen = generation
  // The landing's play button is a real tap (in the parent page), so it need not wait for one inside the frame.
  const tapped = replaying
  const run = tail.then(() => (gen === generation && !options.signal?.aborted ? speakNow(rawText, options, tapped) : undefined))
  tail = run.catch(() => undefined)
  return run
}

async function speakNow(rawText: string, { lang, rate = 0.95, signal }: SpeakOptions, tapped = false): Promise<void> {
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
      if (error instanceof DOMException && error.name === 'NotAllowedError' && !audioUnlocked() && !tapped) {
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
  if (!audioUnlocked() && !tapped) {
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
    let watchdog = setTimeout(check, estimatedMs + 4000)
    // A paused sentence (the landing's pause button) is not a stuck one.
    function check() {
      if (synth.paused) watchdog = setTimeout(check, 1000)
      else done()
    }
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

/* ---- Embedded in the landing page: speech only on the visitor's request ----
 * The landing posts {type:'zubaan:speak'} (play, or resume after a pause), {type:'zubaan:pause'} and
 * {type:'zubaan:stop'}; the app answers {type:'zubaan:speech', state:'playing'|'paused'|'idle'}. */

type Line = { text: string; options: SpeakOptions }
let heard: { hash: string; gen: number; lines: Line[] } | null = null
let replaying = false
let embedState: 'idle' | 'playing' | 'paused' = 'idle'

function remember(text: string, { lang, rate }: SpeakOptions): void {
  const hash = window.location.hash
  if (!heard || heard.hash !== hash || heard.gen !== generation) heard = { hash, gen: generation, lines: [] }
  heard.lines.push({ text, options: { lang, rate } })
}

/** What the screen on show would read aloud; a screen that speaks nothing by itself is read by its headings. */
function screenLines(): Line[] {
  if (heard && heard.hash === window.location.hash && heard.lines.length) return heard.lines
  const text = Array.from(document.querySelectorAll('main h1, main h2, h1'))
    .map((h) => h.textContent?.trim() ?? '')
    .filter((x, i, all) => x && all.indexOf(x) === i)
    .join('. ')
  return text ? [{ text, options: { lang: document.documentElement.lang || 'hi-IN' } }] : []
}

function tellParent(state: typeof embedState): void {
  embedState = state
  window.parent.postMessage({ type: 'zubaan:speech', state }, window.location.origin)
}

function stopEmbedded(): void {
  if (embedState === 'paused' && hasWebSynthesis()) window.speechSynthesis.resume()
  cancelSpeech()
  if (embedState !== 'idle') tellParent('idle')
}

async function playScreen(): Promise<void> {
  if (embedState === 'paused') {
    if (!resumeCloudVoice() && hasWebSynthesis()) window.speechSynthesis.resume()
    tellParent('playing')
    return
  }
  stopEmbedded()
  const lines = screenLines()
  if (!lines.length) {
    tellParent('idle')
    return
  }
  const gen = generation
  tellParent('playing')
  replaying = true
  let last: Promise<void> = Promise.resolve()
  try {
    for (const line of lines) last = speak(line.text, line.options)
  } finally {
    replaying = false
  }
  await last
  if (gen === generation && embedState !== 'idle') tellParent('idle')
}

function pauseScreen(): void {
  if (embedState !== 'playing') return
  if (!pauseCloudVoice() && hasWebSynthesis()) window.speechSynthesis.pause()
  tellParent('paused')
}

if (isEmbedded() && typeof window !== 'undefined') {
  window.addEventListener('message', (e: MessageEvent) => {
    if (e.origin !== window.location.origin || e.source !== window.parent) return
    const type = (e.data as { type?: unknown } | null)?.type
    if (type === 'zubaan:speak') void playScreen()
    else if (type === 'zubaan:pause') pauseScreen()
    else if (type === 'zubaan:stop') stopEmbedded()
  })
  // a new screen: whatever was playing belonged to the old one
  window.addEventListener('hashchange', stopEmbedded)
}
