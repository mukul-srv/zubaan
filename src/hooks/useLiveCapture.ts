import { useCallback, useEffect, useRef, useState } from 'react'
import { localize, recognitionLang, synthesisLang, type Localized } from '../i18n/languages'
import type { MicFailure } from '../machine/pactMachine'
import { AudioCapture, MicError, syntheticPeaks } from '../services/audio/capture'
import { getSpeechEngine, type RecognitionSession } from '../services/speech/recognition'
import { cancelSpeech, speak } from '../services/speech/synthesis'
import { putRecording } from '../services/storage/audioStore'
import type { CaptureResult, CaptureSource, Language } from '../types/pact'

export const SILENCE_TIMEOUT_MS = 10000
const DEMO_WORD_INTERVAL_MS = 110
const DEMO_AUTOFINISH_MS = 1400
const SILENCE_PROMPT_MIN_MS = 4000
/** Hands-free: quiet this long after people stop talking ends the session automatically. */
export const END_OF_CONVERSATION_MS = 12000
const END_COUNTDOWN_MS = 5000
const MIN_WORDS_FOR_AUTO_END = 8

const SILENCE_PROMPT: Localized = {
  hinglish: 'Koi aawaz nahi suni gayi. Dobara bolein.',
  hindi: 'कोई आवाज़ नहीं सुनी गई। दोबारा बोलें।',
  english: 'Koi aawaz nahi suni gayi. Dobara bolein. No speech was heard, please speak again.',
  bengali: 'কোনো আওয়াজ শোনা যায়নি। আবার বলুন।',
  marathi: 'कोणताही आवाज ऐकू आला नाही. पुन्हा बोला.',
  gujarati: 'કોઈ અવાજ સંભળાયો નહીં. ફરી બોલો.',
  punjabi: 'ਕੋਈ ਆਵਾਜ਼ ਨਹੀਂ ਸੁਣੀ। ਦੁਬਾਰਾ ਬੋਲੋ।',
  tamil: 'எந்த ஒலியும் கேட்கவில்லை. மீண்டும் பேசுங்கள்.',
  telugu: 'ఏ శబ్దం వినిపించలేదు. మళ్ళీ మాట్లాడండి.',
  kannada: 'ಯಾವುದೇ ಧ್ವನಿ ಕೇಳಿಸಲಿಲ್ಲ. ಮತ್ತೆ ಮಾತನಾಡಿ.',
  malayalam: 'ഒരു ശബ്ദവും കേട്ടില്ല. വീണ്ടും സംസാരിക്കൂ.',
  odia: 'କୌଣସି ଶବ୍ଦ ଶୁଣାଗଲା ନାହିଁ। ପୁଣି କୁହନ୍ତୁ।',
  urdu: 'کوئی آواز سنائی نہیں دی۔ دوبارہ بولیں۔',
  assamese: "কোনো শব্দ শুনা নগ'ল। আকৌ কওক।",
}

export interface LiveCaptureOptions {
  source: CaptureSource
  presetTranscript: string | null
  language: Language
  speechRate: number
  /** false = the people chose not to keep the conversation audio; only the transcript is used. */
  keepAudio?: boolean
  /** Multiplies the silence and end-of-conversation waits ("more time" setting). */
  timeScale?: number
  onMicFailure: (kind: MicFailure) => void
  onDemoComplete: () => void
  /** Called when hands-free mode detects the conversation has ended. */
  onConversationEnd: () => void
}

export interface LiveCapture {
  finalText: string
  interim: string
  elapsedMs: number
  /** Real microphone loudness reader for the waveform, or null when no audio level is available. */
  readLevel: (() => number) | null
  silenced: boolean
  recording: boolean
  demoDone: boolean
  /** Seconds until hands-free auto-finish, or null when people are still talking. */
  endingIn: number | null
  keepListening: () => void
  resume: () => void
  finish: () => Promise<CaptureResult>
}

function newId(): string {
  return typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `rec-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function useLiveCapture(options: LiveCaptureOptions): LiveCapture {
  const { source, presetTranscript, language, speechRate } = options
  const [finalText, setFinalText] = useState('')
  const [interim, setInterim] = useState('')
  const [elapsedMs, setElapsedMs] = useState(0)
  const [hasLevels, setHasLevels] = useState(false)
  const levelRef = useRef({ value: 0, at: 0 })
  const hasLevelsRef = useRef(false)
  const [silenced, setSilenced] = useState(false)
  const [recording, setRecording] = useState(false)
  const [demoDone, setDemoDone] = useState(false)
  const [endingIn, setEndingIn] = useState<number | null>(null)
  const lastSpeechAt = useRef(0)
  const lastHeardText = useRef('')

  const callbacks = useRef(options)
  useEffect(() => {
    callbacks.current = options
  })

  const startedAt = useRef(0)
  const guardStart = useRef(0)
  const finalRef = useRef('')
  const interimRef = useRef('')
  const baseRef = useRef('')
  const silencedRef = useRef(false)
  const finishedRef = useRef(false)
  const recognitionActive = useRef(false)
  const captureRef = useRef<AudioCapture | null>(null)
  const sessionRef = useRef<RecognitionSession | null>(null)
  /** Last recognition session, kept after stop() so native engines can hand over their audio. */
  const lastSessionRef = useRef<RecognitionSession | null>(null)
  const startRecognitionRef = useRef<() => void>(() => undefined)
  const demoWords = useRef<string[]>([])
  const demoIndex = useRef(0)

  const setFinal = useCallback((text: string) => {
    finalRef.current = text
    setFinalText(text)
  }, [])

  const setInterimText = useCallback((text: string) => {
    interimRef.current = text
    setInterim(text)
  }, [])

  const pushLevel = useCallback((value: number) => {
    levelRef.current = { value, at: performance.now() }
    if (!hasLevelsRef.current) {
      hasLevelsRef.current = true
      setHasLevels(true)
    }
  }, [])

  const readLevel = useCallback((): number => {
    const capture = captureRef.current
    if (capture) return capture.level()
    const { value, at } = levelRef.current
    const age = performance.now() - at
    return age > 500 ? 0 : value * (1 - age / 500)
  }, [])

  useEffect(() => {
    let cancelled = false
    finishedRef.current = false
    recognitionActive.current = false
    startedAt.current = performance.now()
    guardStart.current = performance.now()
    const timers: ReturnType<typeof setInterval>[] = []

    if (source === 'demo') {
      demoWords.current = (presetTranscript ?? '').split(/\s+/).filter(Boolean)
      demoIndex.current = 0
      let autoFinish: ReturnType<typeof setTimeout> | null = null
      timers.push(
        setInterval(() => {
          setElapsedMs(performance.now() - startedAt.current)
          if (demoIndex.current >= demoWords.current.length) return
          const word = demoWords.current[demoIndex.current]
          pushLevel(0.3 + Math.min(0.6, word.length / 12))
          demoIndex.current++
          setFinal(demoWords.current.slice(0, demoIndex.current).join(' '))
          if (demoIndex.current === demoWords.current.length) {
            setDemoDone(true)
            autoFinish = setTimeout(() => {
              if (!cancelled) callbacks.current.onDemoComplete()
            }, DEMO_AUTOFINISH_MS)
          }
        }, DEMO_WORD_INTERVAL_MS),
      )
      return () => {
        cancelled = true
        timers.forEach(clearInterval)
        if (autoFinish) clearTimeout(autoFinish)
      }
    }

    const engine = getSpeechEngine()
    const lang = recognitionLang(language)

    const startRecognition = () => {
      recognitionActive.current = true
      sessionRef.current?.stop()
      sessionRef.current = lastSessionRef.current = engine.start(lang, {
        onResult: (text, partial) => {
          if (cancelled) return
          setFinal(`${baseRef.current} ${text}`.trim())
          setInterimText(partial)
        },
        onLevel: (level) => {
          if (!cancelled) pushLevel(level)
        },
        onError: (code) => {
          if (cancelled) return
          if (code === 'not-allowed') callbacks.current.onMicFailure('denied')
          else if (code === 'unsupported') callbacks.current.onMicFailure('unsupported')
          else if (code === 'network') callbacks.current.onMicFailure('error')
          else if (code === 'audio-capture' && captureRef.current) {
            const capture = captureRef.current
            captureRef.current = null
            setRecording(false)
            void capture.stop()
            baseRef.current = finalRef.current
            startRecognition()
          }
        },
      })
    }
    startRecognitionRef.current = startRecognition

    const begin = async () => {
      if (!engine.isSupported()) {
        callbacks.current.onMicFailure('unsupported')
        return
      }
      if (!engine.exclusiveMic && AudioCapture.isSupported()) {
        const capture = new AudioCapture()
        try {
          await capture.start()
          if (cancelled) {
            void capture.stop()
            return
          }
          captureRef.current = capture
          setRecording(true)
          pushLevel(0)
        } catch (error) {
          if (cancelled) return
          callbacks.current.onMicFailure(error instanceof MicError ? error.kind : 'error')
          return
        }
      }
      if (cancelled) return
      guardStart.current = performance.now()
      startRecognition()
    }
    void begin()

    timers.push(
      setInterval(() => {
        const now = performance.now()
        setElapsedMs(now - startedAt.current)
        const heardText = `${finalRef.current} ${interimRef.current}`.trim()
        const heard = heardText.length > 0
        if (heardText !== lastHeardText.current) {
          lastHeardText.current = heardText
          lastSpeechAt.current = now
          setEndingIn(null)
        } else if (heard && !silencedRef.current && !finishedRef.current) {
          const words = heardText.split(/\s+/).length
          const quietFor = now - lastSpeechAt.current
          const endAfter = END_OF_CONVERSATION_MS * (callbacks.current.timeScale ?? 1)
          if (words >= MIN_WORDS_FOR_AUTO_END && quietFor >= endAfter - END_COUNTDOWN_MS) {
            const remaining = Math.ceil((endAfter - quietFor) / 1000)
            if (remaining <= 0) {
              setEndingIn(null)
              callbacks.current.onConversationEnd()
            } else {
              setEndingIn(remaining)
            }
          }
        }
        if (!heard && recognitionActive.current && !silencedRef.current && now - guardStart.current >= SILENCE_TIMEOUT_MS * (callbacks.current.timeScale ?? 1)) {
          silencedRef.current = true
          setSilenced(true)
          sessionRef.current?.stop()
          sessionRef.current = null
          const minimumDisplay = new Promise((resolve) => setTimeout(resolve, SILENCE_PROMPT_MIN_MS))
          const prompt = speak(localize(SILENCE_PROMPT, language), { lang: synthesisLang(language), rate: speechRate })
          void Promise.all([prompt, minimumDisplay]).then(() => {
            if (cancelled || finishedRef.current || !silencedRef.current) return
            silencedRef.current = false
            setSilenced(false)
            guardStart.current = performance.now()
            startRecognition()
          })
        }
      }, 250),
    )

    return () => {
      cancelled = true
      timers.forEach(clearInterval)
      sessionRef.current?.stop()
      sessionRef.current = null
      // Cancelled before finish(): drain native audio so it is not attributed to the next session.
      if (!finishedRef.current) void lastSessionRef.current?.audio?.()
      cancelSpeech()
      if (captureRef.current) {
        void captureRef.current.stop()
        captureRef.current = null
      }
    }
  }, [source, presetTranscript, language, speechRate, setFinal, setInterimText, pushLevel])

  const keepListening = useCallback(() => {
    lastSpeechAt.current = performance.now()
    setEndingIn(null)
  }, [])

  const resume = useCallback(() => {
    cancelSpeech()
    silencedRef.current = false
    setSilenced(false)
    baseRef.current = finalRef.current
    guardStart.current = performance.now()
    startRecognitionRef.current()
  }, [])

  const finish = useCallback(async (): Promise<CaptureResult> => {
    finishedRef.current = true
    cancelSpeech()
    sessionRef.current?.stop()
    sessionRef.current = null
    const durationMs = Math.round(performance.now() - startedAt.current)

    if (source === 'demo') {
      const transcript = demoWords.current.slice(0, Math.max(demoIndex.current, 1)).join(' ')
      return { transcript, source, recordingId: null, peaks: syntheticPeaks(transcript), durationMs }
    }

    const transcript = `${finalRef.current} ${interimRef.current}`.replace(/\s+/g, ' ').trim()
    const capture = captureRef.current
    captureRef.current = null
    const output = capture
      ? await capture.stop()
      : { blob: (await lastSessionRef.current?.audio?.()) ?? null, peaks: syntheticPeaks(transcript), durationMs }
    lastSessionRef.current = null
    let recordingId: string | null = null
    if (output.blob && callbacks.current.keepAudio !== false) {
      const id = newId()
      try {
        await putRecording(id, output.blob)
        recordingId = id
      } catch {
        recordingId = null
      }
    }
    return { transcript, source, recordingId, peaks: output.peaks, durationMs: output.durationMs || durationMs }
  }, [source])

  return {
    finalText,
    interim,
    elapsedMs,
    readLevel: hasLevels ? readLevel : null,
    silenced,
    recording,
    demoDone,
    endingIn,
    keepListening,
    resume,
    finish,
  }
}
