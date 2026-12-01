import { useCallback, useEffect, useRef, useState } from 'react'
import { classifyReply, type VoiceReply } from '../i18n/format'
import { recognitionLang } from '../i18n/languages'
import { AudioCapture, MicError, type MicErrorKind } from '../services/audio/capture'
import { digestBlob } from '../services/certificate/seal'
import { usePrefs } from '../components/prefs'
import { getSpeechEngine, type RecognitionSession } from '../services/speech/recognition'
import { putRecording } from '../services/storage/audioStore'
import { signatureFromBlob, type VoiceSignature } from '../services/voice/signature'
import type { Language, Party } from '../types/pact'

export type TurnKind = 'enroll' | 'consent'

export interface TurnResult {
  reply: Exclude<VoiceReply, null> | null
  heard: string
  /** Name spoken in an enrolment phrase ("Mera naam Ramesh hai"). */
  name: string | null
  clipId: string | null
  clipDigest: string | null
  signature: VoiceSignature | null
  /** False when this device cannot record raw audio next to speech recognition (native recognisers). */
  audioAvailable: boolean
  /** Set when the microphone or speech recognition could not be used at all. */
  micError: MicErrorKind | null
}

/** Test seam: e2e specs may supply voice signatures because fake microphones produce a synthetic tone. */
type VoiceTestHook = (context: { kind: TurnKind; party: Party }) => VoiceSignature | null
declare global {
  interface Window {
    __ZUBAAN_TEST_VOICE__?: VoiceTestHook
  }
}

const TURN_TIMEOUT_MS = 10000
/** After a yes/no is heard, keep recording briefly so the clip holds the whole phrase. */
const TAIL_MS = 600

const NAME_PATTERNS = [
  /(?:mera|meraa)\s+naam\s+([\p{L}\p{M}]+(?:\s+[\p{L}\p{M}]+)?)\s+(?:hai|he)/iu,
  /(?:main|mai|mein)\s+([\p{L}\p{M}]+)\s+(?:hoon|hun|hu)\b/iu,
  /^\s*(?:main|mai)\s+([\p{L}\p{M}]+)\s*[,.।]?\s+(?:haan|han|ha|theek|thik|ji)\b/iu,
  /^\s*मैं\s+([\p{L}\p{M}]+)\s*[,।]?\s+(?:हाँ|हां|ठीक|जी)/u,
  /my\s+name\s+is\s+([\p{L}\p{M}]+(?:\s+[\p{L}\p{M}]+)?)/iu,
  /i\s+am\s+([\p{L}\p{M}]+)/iu,
  /मेरा\s+नाम\s+([\p{L}\p{M}]+(?:\s+[\p{L}\p{M}]+)?)\s+है/u,
  /मैं\s+([\p{L}\p{M}]+)\s+हूँ/u,
  /माझे\s+नाव\s+([\p{L}\p{M}]+)/u,
  /என்\s+பெயர்\s+([\p{L}\p{M}]+)/u,
  /నా\s+పేరు\s+([\p{L}\p{M}]+)/u,
  /ನನ್ನ\s+ಹೆಸರು\s+([\p{L}\p{M}]+)/u,
  /എന്റെ\s+പേര്\s+([\p{L}\p{M}]+)/u,
  /আমার\s+নাম\s+([\p{L}\p{M}]+)/u,
  /মোৰ\s+নাম\s+([\p{L}\p{M}]+)/u,
  /મારું\s+નામ\s+([\p{L}\p{M}]+)/u,
  /ਮੇਰਾ\s+ਨਾਮ\s+([\p{L}\p{M}]+)/u,
  /ମୋ\s+ନାମ\s+([\p{L}\p{M}]+)/u,
  /میرا\s+نام\s+([\p{L}\p{M}]+)/u,
]
const NOT_NAMES = /^(haan|han|yes|recording|ok|theek|the|a|ji|sehmat|bhi|toh|to|जी|हाँ|सहमत|भी)$/iu

export function extractName(text: string): string | null {
  // People correct themselves ("naam Babloo hai... arre Raju hai"): the last name said wins.
  const hits = NAME_PATTERNS.flatMap((p) => [...text.matchAll(new RegExp(p.source, p.flags.includes('g') ? p.flags : `${p.flags}g`))]).sort(
    (a, b) => (b.index ?? 0) - (a.index ?? 0),
  )
  const correction = /(arre|nahi|sorry|matlab)\s+([\p{L}\p{M}]+)\s+(hai|he|hoon)\b/iu.exec(text)
  if (correction && (correction.index ?? 0) > (hits[0]?.index ?? -1) && !NOT_NAMES.test(correction[2])) {
    return correction[2].charAt(0).toLocaleUpperCase() + correction[2].slice(1)
  }
  for (const match of hits) {
    const raw = match?.[1]?.trim()
    if (raw && !NOT_NAMES.test(raw.split(/\s+/)[0])) {
      return raw
        .split(/\s+/)
        .filter((w) => !NOT_NAMES.test(w))
        .map((w) => w.charAt(0).toLocaleUpperCase() + w.slice(1))
        .join(' ')
    }
  }
  return null
}

function newId(): string {
  return typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `clip-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/**
 * Captures one spoken reply ("Mera naam Ramesh hai, recording ke liye haan" / "Haan, main sehmat hoon"):
 * what was said (speech recognition) plus the audio clip and its voice signature (for matching who said it).
 */
export function useVoiceTurn(language: Language) {
  const { moreTime } = usePrefs()
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState('')
  const captureRef = useRef<AudioCapture | null>(null)
  const sessionRef = useRef<RecognitionSession | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const activeRef = useRef(false)

  const cleanup = useCallback(() => {
    activeRef.current = false
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
    const session = sessionRef.current
    session?.stop()
    // Drain any audio a native engine recorded, so it cannot leak into the next person's clip.
    void session?.audio?.()
    sessionRef.current = null
    const capture = captureRef.current
    captureRef.current = null
    if (capture) void capture.stop()
    setListening(false)
  }, [])

  useEffect(() => cleanup, [cleanup])

  const level = useCallback(() => captureRef.current?.level() ?? 0, [])

  const listen = useCallback(
    (kind: TurnKind, party: Party, lang: Language = language): Promise<TurnResult> =>
      new Promise((resolve) => {
        cleanup()
        activeRef.current = true
        setHeard('')
        setListening(true)
        const engine = getSpeechEngine()
        let text = ''
        let settled = false
        let micError: MicErrorKind | null = null

        const finish = async (reply: TurnResult['reply']) => {
          if (settled) return
          settled = true
          if (timerRef.current) clearTimeout(timerRef.current)
          await new Promise((r) => setTimeout(r, reply ? TAIL_MS : 0))
          const session = sessionRef.current
          session?.stop()
          sessionRef.current = null
          const capture = captureRef.current
          captureRef.current = null
          const output = capture ? await capture.stop() : null
          // Native recognisers own the microphone; they hand over what they recorded after stop().
          const nativeBlob = !capture && session?.audio ? await session.audio() : null
          const blob = output?.blob ?? nativeBlob
          let clipId: string | null = null
          if (blob && reply) {
            const id = newId()
            try {
              await putRecording(id, blob)
              clipId = id
            } catch {
              clipId = null
            }
          }
          // Test seam: compiled out of real builds (VITE_E2E is only '1' for end-to-end test builds).
          const testHook = import.meta.env.VITE_E2E === '1' && typeof window !== 'undefined' ? window.__ZUBAAN_TEST_VOICE__ : undefined
          const signature = testHook ? testHook({ kind, party }) : blob ? await signatureFromBlob(blob) : null
          activeRef.current = false
          setListening(false)
          resolve({
            reply,
            heard: text,
            name: kind === 'enroll' ? extractName(text) : null,
            clipId,
            clipDigest: clipId ? await digestBlob(blob) : null,
            signature,
            audioAvailable: !!capture || !!nativeBlob || !!testHook,
            micError,
          })
        }

        const begin = async () => {
          if (!engine.exclusiveMic && AudioCapture.isSupported()) {
            const capture = new AudioCapture()
            try {
              await capture.start()
              if (!activeRef.current) {
                void capture.stop()
                return
              }
              captureRef.current = capture
            } catch (error) {
              captureRef.current = null
              if (error instanceof MicError) {
                micError = error.kind
                void finish(null)
                return
              }
            }
          }
          if (!activeRef.current) return
          sessionRef.current = engine.start(recognitionLang(lang), {
            onResult: (finalText, interim) => {
              text = `${finalText} ${interim}`.trim()
              setHeard(text)
              const reply = classifyReply(finalText) ?? (interim ? null : classifyReply(text))
              if (reply) void finish(reply)
            },
            onError: (code) => {
              if (code === 'not-allowed' || code === 'unsupported' || code === 'audio-capture' || code === 'network') {
                micError = code === 'not-allowed' ? 'denied' : code === 'unsupported' ? 'unsupported' : 'error'
                void finish(null)
              }
            },
          })
          timerRef.current = setTimeout(() => void finish(classifyReply(text)), TURN_TIMEOUT_MS * (moreTime ? 2 : 1))
        }
        void begin()
      }),
    [cleanup, language, moreTime],
  )

  return { listen, cancel: cleanup, listening, heard, level }
}
