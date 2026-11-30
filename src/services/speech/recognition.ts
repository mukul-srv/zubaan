export type RecognitionErrorCode = 'not-allowed' | 'no-speech' | 'network' | 'audio-capture' | 'aborted' | 'unsupported' | 'other'

export interface RecognitionHandlers {
  onResult: (finalText: string, interimText: string) => void
  /** Live microphone loudness in [0, 1], for engines that can report it (native recognisers). */
  onLevel?: (level: number) => void
  onError: (code: RecognitionErrorCode) => void
  onEnd?: () => void
}

export interface RecognitionSession {
  stop: () => void
  /**
   * Engines that hold the microphone exclusively (native recognisers) may record what they heard.
   * Resolves after stop() with that audio (e.g. WAV), or null when the engine could not record it.
   */
  audio?: () => Promise<Blob | null>
}

/** Platform-neutral speech-to-text engine. Web uses the Web Speech API; native shells can swap in a plugin. */
export interface SpeechEngine {
  readonly name: string
  /** True when the engine needs the microphone exclusively (native recognisers), so no parallel recording. */
  readonly exclusiveMic: boolean
  isSupported: () => boolean
  start: (lang: string, handlers: RecognitionHandlers) => RecognitionSession
}

interface WebSpeechAlternative {
  transcript: string
}

interface WebSpeechResult {
  isFinal: boolean
  0: WebSpeechAlternative
}

interface WebSpeechEvent {
  resultIndex: number
  results: ArrayLike<WebSpeechResult>
}

interface WebSpeechErrorEvent {
  error: string
}

interface WebSpeechRecognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: WebSpeechEvent) => void) | null
  onerror: ((event: WebSpeechErrorEvent) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type WebSpeechCtor = new () => WebSpeechRecognition

function getCtor(): WebSpeechCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: WebSpeechCtor; webkitSpeechRecognition?: WebSpeechCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

function mapError(code: string): RecognitionErrorCode {
  if (code === 'not-allowed' || code === 'service-not-allowed') return 'not-allowed'
  if (code === 'no-speech' || code === 'network' || code === 'audio-capture' || code === 'aborted') return code
  return 'other'
}

/**
 * Web Speech API engine. Browsers end continuous sessions after pauses,
 * so the session transparently restarts until stop() is called.
 */
export const webSpeechEngine: SpeechEngine = {
  name: 'web-speech',
  exclusiveMic: false,
  isSupported: () => getCtor() !== null,
  start(lang, handlers) {
    const Ctor = getCtor()
    if (!Ctor) {
      handlers.onError('unsupported')
      return { stop: () => undefined }
    }
    let stopped = false
    let committed = ''
    let recognition: WebSpeechRecognition | null = null
    let restarts = 0

    const spawn = () => {
      const r = new Ctor()
      r.lang = lang
      r.continuous = true
      r.interimResults = true
      r.maxAlternatives = 1
      let sessionFinal = ''
      r.onresult = (event) => {
        let interim = ''
        sessionFinal = ''
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i]
          if (result.isFinal) sessionFinal += `${result[0].transcript} `
          else interim += result[0].transcript
        }
        restarts = 0
        handlers.onResult(`${committed}${sessionFinal}`.replace(/\s+/g, ' ').trim(), interim.trim())
      }
      r.onerror = (event) => {
        const code = mapError(event.error)
        if (code === 'no-speech' || code === 'aborted') return
        if (code === 'not-allowed' || code === 'audio-capture') stopped = true
        handlers.onError(code)
      }
      r.onend = () => {
        committed = `${committed}${sessionFinal}`
        if (!stopped && restarts < 20) {
          restarts++
          try {
            spawn()
            return
          } catch {
            stopped = true
          }
        }
        handlers.onEnd?.()
      }
      recognition = r
      r.start()
    }

    try {
      spawn()
    } catch {
      handlers.onError('other')
    }

    return {
      stop: () => {
        stopped = true
        try {
          recognition?.stop()
        } catch {
          recognition?.abort()
        }
      },
    }
  },
}

let activeEngine: SpeechEngine = webSpeechEngine

export function setSpeechEngine(engine: SpeechEngine): void {
  activeEngine = engine
}

export function getSpeechEngine(): SpeechEngine {
  return activeEngine
}
