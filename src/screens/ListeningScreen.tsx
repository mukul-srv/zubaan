import { CheckCircle2, MicOff, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { ListeningPill } from '../components/ListeningPill'
import { ConfirmDialog, ScreenHeading, Steps, Txt } from '../components/ui'
import { usePrefs } from '../components/prefs'
import { Waveform } from '../components/Waveform'
import { useLiveCapture } from '../hooks/useLiveCapture'
import { useSessionKeepAlive } from '../hooks/useSessionKeepAlive'
import { label } from '../i18n/labels'
import { t } from '../i18n/ui'
import type { MicFailure } from '../machine/pactMachine'
import type { CaptureResult, CaptureSource, Language } from '../types/pact'

interface ListeningScreenProps {
  source: CaptureSource
  presetTranscript: string | null
  language: Language
  speechRate: number
  keepAudio: boolean
  /** Renewing an existing agreement: only the changes need to be spoken. */
  renewing?: boolean
  onFinish: (capture: CaptureResult) => void
  onCancel: () => void
  onMicFailure: (kind: MicFailure) => void
}

/** Discarding a recording longer than this asks for confirmation first. */
const CONFIRM_DISCARD_AFTER_MS = 10000
/** Loud audio with no new words for this long suggests a noisy place. */
const NOISE_WINDOW_MS = 5000
const NOISE_LEVEL = 0.35

export function ListeningScreen({ source, presetTranscript, language, speechRate, keepAudio, renewing = false, onFinish, onCancel, onMicFailure }: ListeningScreenProps) {
  const { announce, moreTime } = usePrefs()
  const [finishing, setFinishing] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [noisy, setNoisy] = useState(false)
  const finishingRef = useRef(false)
  const transcriptRef = useRef<HTMLDivElement>(null)
  const isDemo = source === 'demo'

  const complete = async () => {
    if (finishingRef.current) return
    finishingRef.current = true
    setFinishing(true)
    onFinish(await live.finish())
  }

  const live = useLiveCapture({
    source,
    presetTranscript,
    language,
    speechRate,
    keepAudio,
    timeScale: moreTime ? 2 : 1,
    onMicFailure,
    onDemoComplete: () => void complete(),
    onConversationEnd: () => void complete(),
  })

  useSessionKeepAlive(!isDemo && !finishing, { title: t('keepaliveTitle', language), body: t('keepaliveBody', language) })

  useEffect(() => {
    announce(t('listeningTitle', language))
  }, [announce, language])

  useEffect(() => {
    const box = transcriptRef.current
    if (box) box.scrollTop = box.scrollHeight
  }, [live.finalText, live.interim, expanded])

  // Noise hint: loud input for a while without any new recognised words.
  const wordsRef = useRef({ text: '', at: 0, loud: 0 })
  useEffect(() => {
    if (isDemo || !live.readLevel) return
    const read = live.readLevel
    const timer = setInterval(() => {
      const now = performance.now()
      const text = `${live.finalText} ${live.interim}`
      const w = wordsRef.current
      if (text !== w.text) {
        wordsRef.current = { text, at: now, loud: 0 }
        setNoisy(false)
        return
      }
      w.loud = read() > NOISE_LEVEL ? w.loud + 250 : Math.max(0, w.loud - 250)
      setNoisy(now - w.at > NOISE_WINDOW_MS && w.loud > NOISE_WINDOW_MS * 0.6)
    }, 250)
    return () => clearInterval(timer)
  }, [isDemo, live.readLevel, live.finalText, live.interim])

  const requestCancel = () => {
    if (!isDemo && live.elapsedMs > CONFIRM_DISCARD_AFTER_MS) setConfirming(true)
    else onCancel()
  }

  const empty = !live.finalText && !live.interim
  const badge = isDemo ? 'DEMO' : live.recording ? 'REC' : 'LIVE'
  const active = !live.silenced && !finishing

  return (
    <div className="flex flex-col gap-6 pb-48">
      <Steps current={1} />
      <section className="flex flex-col items-center gap-4 text-center">
        {live.silenced && <MicOff className="size-7 text-slate-400" strokeWidth={1.5} aria-hidden />}
        <ScreenHeading>{live.silenced ? label('noSpeech', language) : <Txt k="listeningTitle" />}</ScreenHeading>
        <p className="max-w-xs text-base text-slate-400">{renewing ? <Txt k="renewHint" /> : label('handsFree', language)}</p>
        <div className="flex w-full justify-center py-4">
          <Waveform readLevel={live.readLevel} active={active} bars={19} className="h-52 w-60" />
        </div>
      </section>

      {noisy && !live.silenced && (
        <p role="alert" className="text-lg font-medium">
          <Txt k="noiseWarning" />
        </p>
      )}

      {live.silenced && (
        <div role="alert" className="flex flex-col gap-3">
          <p className="text-lg font-medium">
            <Txt k="noSpeechBody" />
          </p>
          <Button variant="primary" onClick={live.resume} icon={<RotateCcw className="size-5" aria-hidden />}>
            {label('resume', language)}
          </Button>
        </div>
      )}

      <section aria-labelledby="transcript-heading" className="flex flex-col gap-2">
        <h2 id="transcript-heading" className="font-mono text-base lowercase text-slate-400">
          {label('liveTranscript', language)}
        </h2>
        <div ref={transcriptRef} className={`${expanded ? 'max-h-80' : 'max-h-[7.5rem]'} min-h-16 overflow-y-auto text-[1.35rem] leading-[1.75] tracking-tight underline decoration-slate-500 decoration-dotted decoration-1 underline-offset-[7px]`}>
          {empty ? (
            <span>{label('speakPlaceholder', language)}</span>
          ) : (
            <>
              <span>{live.finalText}</span> <span className="italic">{live.interim}</span>
            </>
          )}
        </div>
        <Button variant="ghost" onClick={() => setExpanded((e) => !e)} aria-expanded={expanded}>
          <Txt k={expanded ? 'hideWords' : 'showWords'} />
        </Button>
        {isDemo && live.demoDone && (
          <p className="flex items-center gap-2 text-base">
            <CheckCircle2 className="size-5" aria-hidden /> <Txt k="practiceDoneTitle" />
          </p>
        )}
      </section>

      <ListeningPill
        badge={badge}
        elapsedMs={live.elapsedMs}
        readLevel={live.readLevel}
        active={active}
        endingIn={isDemo ? null : live.endingIn}
        expanded={expanded}
        finishing={finishing}
        onToggleExpanded={() => setExpanded((e) => !e)}
        onKeepListening={live.keepListening}
        onFinish={() => void complete()}
        onCancel={requestCancel}
      />

      {confirming && (
        <ConfirmDialog
          title={t('discardTitle', language)}
          body={t('discardBody', language)}
          confirmLabel={t('discardYes', language)}
          cancelLabel={t('discardNo', language)}
          onConfirm={onCancel}
          onCancel={() => setConfirming(false)}
        />
      )}
    </div>
  )
}
