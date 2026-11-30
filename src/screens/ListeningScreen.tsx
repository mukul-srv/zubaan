import { CheckCircle2, Mic, MicOff, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Bi } from '../components/Bi'
import { Button } from '../components/Button'
import { ListeningPill } from '../components/ListeningPill'
import { Waveform } from '../components/Waveform'
import { useLiveCapture } from '../hooks/useLiveCapture'
import { useSessionKeepAlive } from '../hooks/useSessionKeepAlive'
import { label } from '../i18n/labels'
import { localize, type Localized } from '../i18n/languages'
import type { MicFailure } from '../machine/pactMachine'
import type { CaptureResult, CaptureSource, Language } from '../types/pact'

interface ListeningScreenProps {
  source: CaptureSource
  presetTranscript: string | null
  language: Language
  speechRate: number
  onFinish: (capture: CaptureResult) => void
  onCancel: () => void
  onMicFailure: (kind: MicFailure) => void
}

const KEEPALIVE_TEXT: Localized<{ title: string; body: string }> = {
  hinglish: { title: 'Zubaan sun raha hai', body: 'Baatcheet record ho rahi hai. Rokne ke liye app kholein.' },
  hindi: { title: 'ज़ुबान सुन रहा है', body: 'बातचीत रिकॉर्ड हो रही है। रोकने के लिए ऐप खोलें।' },
  english: { title: 'Zubaan is listening', body: 'Recording the conversation. Open the app to stop.' },
}

export function ListeningScreen({ source, presetTranscript, language, speechRate, onFinish, onCancel, onMicFailure }: ListeningScreenProps) {
  const [finishing, setFinishing] = useState(false)
  const [expanded, setExpanded] = useState(true)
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
    onMicFailure,
    onDemoComplete: () => void complete(),
    onConversationEnd: () => void complete(),
  })

  useSessionKeepAlive(!isDemo && !finishing, localize(KEEPALIVE_TEXT, language))

  useEffect(() => {
    const box = transcriptRef.current
    if (box) box.scrollTop = box.scrollHeight
  }, [live.finalText, live.interim, expanded])

  const empty = !live.finalText && !live.interim
  const words = `${live.finalText} ${live.interim}`.trim().split(/\s+/)
  const lastWords = empty ? '' : words.slice(-7).join(' ')
  const badge = isDemo ? 'DEMO' : live.recording ? 'REC' : 'LIVE'
  const active = !live.silenced && !finishing

  return (
    <div className="flex flex-col gap-5 pb-36">
      <section className="flex flex-col items-center gap-4 pt-2 text-center">
        <div className="relative grid size-28 place-items-center">
          {active && <span className="pulse-ring absolute inset-0 rounded-full bg-amber-400/30" aria-hidden />}
          <span className={`relative grid size-24 place-items-center rounded-full ${active ? 'bg-amber-400 text-slate-900' : 'bg-slate-700 text-slate-300'}`}>
            {live.silenced ? <MicOff className="size-11" aria-hidden /> : <Mic className="size-11" aria-hidden />}
          </span>
        </div>
        <p className="text-xl font-bold text-amber-300">{live.silenced ? <Bi k="noSpeech" /> : <Bi k="listening" />}</p>
        <p className="max-w-sm text-base text-slate-300">{label('handsFree', language)}</p>
        <div className="w-full rounded-3xl border-2 border-slate-800 bg-slate-950/60 px-4 py-2">
          <Waveform analyser={live.analyser} active={active} synthetic={isDemo || !live.analyser} className="h-20 w-full" />
        </div>
      </section>

      {live.silenced && (
        <div role="alert" className="flex flex-col gap-3 rounded-2xl border-2 border-amber-400 bg-amber-950/70 p-4">
          <p className="flex items-center gap-2 text-lg font-bold text-amber-100">
            <MicOff className="size-6" aria-hidden />
            Koi aawaz nahi suni gayi. Dobara bolein.
          </p>
          <p className="text-base text-amber-100/80">No speech was heard for 10 seconds. Move closer to the phone and speak again.</p>
          <Button variant="primary" onClick={live.resume} icon={<RotateCcw className="size-5" />}>
            <Bi k="resume" />
          </Button>
        </div>
      )}

      {expanded && (
        <section aria-labelledby="transcript-heading">
          <h2 id="transcript-heading" className="mb-2 text-base font-bold text-slate-300">
            <Bi k="liveTranscript" />
          </h2>
          <div
            ref={transcriptRef}
            aria-live="polite"
            className="max-h-64 min-h-32 overflow-y-auto rounded-2xl border-2 border-slate-700 bg-slate-800/70 p-4 text-lg leading-relaxed"
          >
            {empty ? (
              <span className="text-slate-500">
                {language === 'english' ? 'Start talking — words will appear here…' : 'Boliye — shabd yahan dikhenge…'}
              </span>
            ) : (
              <>
                <span className="text-slate-50">{live.finalText}</span> <span className="text-slate-400 italic">{live.interim}</span>
              </>
            )}
          </div>
          {isDemo && live.demoDone && (
            <p className="mt-2 flex items-center gap-2 text-base text-emerald-300">
              <CheckCircle2 className="size-5" aria-hidden /> Demo baatcheet poori / Demo conversation complete
            </p>
          )}
        </section>
      )}

      <ListeningPill
        badge={badge}
        elapsedMs={live.elapsedMs}
        analyser={live.analyser}
        active={active}
        synthetic={isDemo || !live.analyser}
        lastWords={lastWords}
        endingIn={isDemo ? null : live.endingIn}
        expanded={expanded}
        finishing={finishing}
        onToggleExpanded={() => setExpanded((e) => !e)}
        onKeepListening={live.keepListening}
        onFinish={() => void complete()}
        onCancel={onCancel}
      />
    </div>
  )
}
