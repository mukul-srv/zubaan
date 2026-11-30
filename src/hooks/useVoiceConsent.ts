import { useEffect, useRef, useState } from 'react'
import { classifyReply, type VoiceReply } from '../i18n/format'
import { recognitionLang } from '../i18n/languages'
import { getSpeechEngine } from '../services/speech/recognition'
import type { Language } from '../types/pact'

interface VoiceConsentOptions {
  enabled: boolean
  language: Language
  onReply: (reply: Exclude<VoiceReply, null>, heard: string) => void
}

export interface VoiceConsentState {
  supported: boolean
  listening: boolean
  heard: string
  blocked: boolean
}

/** Listens for "Haan / Yes / Theek hai" (or "Nahi / No") while enabled. */
export function useVoiceConsent({ enabled, language, onReply }: VoiceConsentOptions): VoiceConsentState {
  const supported = getSpeechEngine().isSupported()
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState('')
  const [blocked, setBlocked] = useState(false)
  const replyRef = useRef(onReply)
  useEffect(() => {
    replyRef.current = onReply
  })

  useEffect(() => {
    if (!enabled || !supported || blocked) return
    let processed = 0
    let cancelled = false
    const session = getSpeechEngine().start(recognitionLang(language), {
      onResult: (finalText, interim) => {
        if (cancelled) return
        setHeard(interim || finalText.slice(processed))
        if (finalText.length <= processed) return
        const segment = finalText.slice(processed).trim()
        processed = finalText.length
        const reply = classifyReply(segment)
        if (reply) replyRef.current(reply, segment)
      },
      onError: (code) => {
        if (code === 'not-allowed' || code === 'unsupported') setBlocked(true)
      },
      onEnd: () => {
        if (!cancelled) setListening(false)
      },
    })
    setListening(true)
    return () => {
      cancelled = true
      session.stop()
      setListening(false)
      setHeard('')
    }
  }, [enabled, supported, blocked, language])

  return { supported, listening, heard, blocked }
}
