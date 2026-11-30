import { Loader2, Volume2, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Bi } from '../components/Bi'
import { Button } from '../components/Button'
import { ConsentPanel } from '../components/ConsentPanel'
import { DraftPactCard } from '../components/DraftPactCard'
import { InsightsPanel } from '../components/InsightsPanel'
import { useVoiceConsent } from '../hooks/useVoiceConsent'
import { buildReadbackWithUnclear } from '../i18n/format'
import { synthesisLang } from '../i18n/languages'
import { useLanguage } from '../i18n/LanguageContext'
import { bothConsented, missingMandatory, type FieldEdit } from '../machine/pactMachine'
import { cancelSpeech, isSynthesisSupported, speak } from '../services/speech/synthesis'
import type {
  CaptureSource,
  ConsentMethod,
  ConsentState,
  ExtractionTier,
  PactDraft,
  PactInsights,
  ParserEngine,
  Party,
} from '../types/pact'

interface ReviewScreenProps {
  draft: PactDraft
  consent: ConsentState
  source: CaptureSource
  engine: ParserEngine
  tier: ExtractionTier
  insights: PactInsights
  speechRate: number
  sealing: boolean
  onEdit: (edit: FieldEdit) => void
  onConsent: (party: Party, method: ConsentMethod) => void
  onRevoke: (party: Party) => void
  onSeal: () => void
  onCancel: () => void
}

export function ReviewScreen({
  draft,
  consent,
  source,
  engine,
  tier,
  insights,
  speechRate,
  sealing,
  onEdit,
  onConsent,
  onRevoke,
  onSeal,
  onCancel,
}: ReviewScreenProps) {
  const language = useLanguage()
  const [speaking, setSpeaking] = useState(false)
  const [voiceOn, setVoiceOn] = useState(false)
  const [refusal, setRefusal] = useState(false)
  const speechAbort = useRef<AbortController | null>(null)
  const sealRequested = useRef(false)
  const autoVoice = useRef(source === 'mic')

  const locked = missingMandatory(draft).length > 0
  const readback = buildReadbackWithUnclear(draft, language, insights.unclear)
  const latestReadback = useRef(readback)
  useEffect(() => {
    latestReadback.current = readback
  })

  const readAloud = useCallback(async () => {
    speechAbort.current?.abort()
    const controller = new AbortController()
    speechAbort.current = controller
    setSpeaking(true)
    await speak(latestReadback.current, { lang: synthesisLang(language), rate: speechRate, signal: controller.signal })
    if (controller.signal.aborted) return
    setSpeaking(false)
    if (autoVoice.current) {
      autoVoice.current = false
      setVoiceOn(true)
    }
  }, [language, speechRate])

  useEffect(() => {
    void readAloud()
    return () => {
      speechAbort.current?.abort()
      cancelSpeech()
    }
  }, [readAloud])

  const both = bothConsented(consent)
  const voice = useVoiceConsent({
    enabled: voiceOn && !speaking && !locked && !both && !sealing,
    language,
    onReply: (reply) => {
      if (reply === 'no') {
        setRefusal(true)
        setVoiceOn(false)
        return
      }
      setRefusal(false)
      const party: Party | null = !consent.worker ? 'worker' : !consent.employer ? 'employer' : null
      if (party) onConsent(party, 'voice')
    },
  })

  useEffect(() => {
    if (both && !sealRequested.current) {
      sealRequested.current = true
      onSeal()
    }
    if (!both) sealRequested.current = false
  }, [both, onSeal])

  const handleEdit = (edit: FieldEdit) => {
    setRefusal(false)
    onEdit(edit)
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-3xl border-2 border-amber-400/60 bg-amber-400/10 p-4" aria-live="polite">
        <div className="flex items-start gap-3">
          <Volume2 className={`mt-1 size-7 shrink-0 text-amber-400 ${speaking ? 'animate-pulse' : ''}`} aria-hidden />
          <p className="text-lg leading-relaxed font-semibold text-amber-50">{readback}</p>
        </div>
        {isSynthesisSupported() && (
          <Button variant="secondary" block className="mt-3" onClick={() => void readAloud()} disabled={speaking} icon={<Volume2 className="size-5" />}>
            <Bi k="readAgain" />
          </Button>
        )}
      </section>

      <InsightsPanel engine={engine} tier={tier} insights={insights} />

      <DraftPactCard draft={draft} onEdit={handleEdit} />

      <details className="rounded-2xl border-2 border-slate-700 bg-slate-800/40 p-4">
        <summary className="min-h-8 cursor-pointer text-base font-semibold text-slate-300">
          <Bi k="transcript" />
        </summary>
        <p className="mt-3 text-base leading-relaxed whitespace-pre-wrap text-slate-300">{draft.raw_transcript || '—'}</p>
      </details>

      <ConsentPanel
        consent={consent}
        locked={locked}
        voiceSupported={voice.supported && !voice.blocked}
        voiceOn={voiceOn}
        voiceListening={voice.listening}
        voiceHeard={voice.heard}
        voiceRefusal={refusal}
        onConsent={(party) => onConsent(party, 'tap')}
        onRevoke={onRevoke}
        onToggleVoice={() => {
          setRefusal(false)
          setVoiceOn((on) => !on)
        }}
      />

      {sealing && (
        <p className="flex items-center justify-center gap-2 text-lg font-semibold text-emerald-300" role="status">
          <Loader2 className="size-6 animate-spin" aria-hidden /> Samjhauta seal ho raha hai / Sealing agreement…
        </p>
      )}

      <Button variant="ghost" block onClick={onCancel} disabled={sealing} icon={<X className="size-5" />}>
        <Bi k="cancel" />
      </Button>
    </div>
  )
}
