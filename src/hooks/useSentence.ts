import { useCallback, useEffect, useRef, useState } from 'react'
import { usePrefs } from '../components/prefs'
import { recognitionLang } from '../i18n/languages'
import { getSpeechEngine, type RecognitionSession } from '../services/speech/recognition'
import type { Language } from '../types/pact'

/** Quiet after the last words before a short note is taken as finished. */
const END_PAUSE_MS = 1600
const MAX_MS = 12000

export type SentenceResult = { text: string; error: null } | { text: ''; error: 'denied' | 'unsupported' | 'error' }

/**
 * Listens for one short spoken note ("aaj kaam kiya", "Ramesh ka kitna baaki hai?") and resolves with what was
 * said once the speaker pauses. Used by the hisaab and by Ask Zubaan; no audio is kept.
 */
export function useSentence(language: Language) {
  const { moreTime } = usePrefs()
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState('')
  const sessionRef = useRef<RecognitionSession | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const finishRef = useRef<(() => void) | null>(null)

  const clear = () => {
    for (const t of timers.current) clearTimeout(t)
    timers.current = []
  }

  const cancel = useCallback(() => {
    clear()
    sessionRef.current?.stop()
    sessionRef.current = null
    finishRef.current = null
    setListening(false)
  }, [])

  useEffect(() => cancel, [cancel])

  /** Ends listening now and resolves with what was heard so far. */
  const stop = useCallback(() => finishRef.current?.(), [])

  const listen = useCallback(
    (lang: Language = language): Promise<SentenceResult> =>
      new Promise((resolve) => {
        cancel()
        const engine = getSpeechEngine()
        if (!engine.isSupported()) {
          resolve({ text: '', error: 'unsupported' })
          return
        }
        let text = ''
        let done = false
        const scale = moreTime ? 2 : 1
        const startedAt = Date.now()
        const finish = (error: 'denied' | 'unsupported' | 'error' | null = null) => {
          if (done) return
          done = true
          clear()
          sessionRef.current?.stop()
          sessionRef.current = null
          finishRef.current = null
          setListening(false)
          resolve(error ? { text: '', error } : { text: text.trim(), error: null })
        }
        finishRef.current = () => finish()
        setHeard('')
        setListening(true)
        sessionRef.current = engine.start(recognitionLang(lang), {
          onResult: (finalText, interim) => {
            text = `${finalText} ${interim}`.trim()
            setHeard(text)
            clear()
            timers.current.push(setTimeout(() => finish(), END_PAUSE_MS * scale))
            timers.current.push(setTimeout(() => finish(), Math.max(0, MAX_MS * scale - (Date.now() - startedAt))))
          },
          onError: (code) => {
            if (code === 'not-allowed') finish('denied')
            else if (code === 'unsupported') finish('unsupported')
            else if (code === 'audio-capture' || code === 'network') finish('error')
          },
        })
        timers.current.push(setTimeout(() => finish(), MAX_MS * scale))
      }),
    [cancel, language, moreTime],
  )

  return { listen, stop, cancel, listening, heard }
}
