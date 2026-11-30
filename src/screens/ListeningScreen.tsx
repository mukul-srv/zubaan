import { CheckCircle2, Loader2, MicOff, RotateCcw, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Bi } from '../components/Bi'
import { Button } from '../components/Button'
import { Waveform } from '../components/Waveform'
import { useLiveCapture } from '../hooks/useLiveCapture'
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

function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export function ListeningScreen({ source, presetTranscript, language, speechRate, onFinish, onCancel, onMicFailure }: ListeningScreenProps) {
  const [finishing, setFinishing] = useState(false)
  const finishingRef = useRef(false)
  const transcriptRef = useRef<HTMLDivElement>(null)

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
  })

  useEffect(() => {
    const box = transcriptRef.current
    if (box) box.scrollTop = box.scrollHeight
  }, [live.finalText, live.interim])

  const isDemo = source === 'demo'
  const empty = !live.finalText && !live.interim

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <span className="inline-flex min-h-12 items-center gap-2 rounded-full bg-rose-500/15 px-4 font-bold text-rose-300">
          <span className={`size-3 rounded-full bg-rose-500 ${live.silenced ? '' : 'animate-pulse'}`} aria-hidden />
          {isDemo ? 'DEMO' : live.recording ? 'REC' : 'LIVE'}
        </span>
        <span className="font-mono text-3xl font-bold tabular-nums text-slate-50" aria-label="Elapsed time">
          {formatClock(live.elapsedMs)}
        </span>
      </div>

      <div className="rounded-3xl border-2 border-slate-700 bg-slate-950/60 p-4">
        <Waveform analyser={live.analyser} active={!live.silenced && !finishing} synthetic={isDemo || !live.analyser} />
        <p className="mt-2 text-center text-lg font-semibold text-amber-300">
          {live.silenced ? <Bi k="noSpeech" /> : <Bi k="listening" />}
        </p>
      </div>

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

      <section aria-labelledby="transcript-heading">
        <h2 id="transcript-heading" className="mb-2 text-base font-bold text-slate-300">
          <Bi k="liveTranscript" />
        </h2>
        <div
          ref={transcriptRef}
          aria-live="polite"
          className="max-h-64 min-h-40 overflow-y-auto rounded-2xl border-2 border-slate-700 bg-slate-800/70 p-4 text-lg leading-relaxed"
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

      <div className="flex flex-col gap-3">
        <Button
          size="lg"
          block
          onClick={() => void complete()}
          disabled={finishing}
          icon={finishing ? <Loader2 className="size-6 animate-spin" /> : <CheckCircle2 className="size-6" />}
        >
          <Bi k="finishParse" />
        </Button>
        <Button variant="ghost" block onClick={onCancel} disabled={finishing} icon={<X className="size-5" />}>
          <Bi k="cancel" />
        </Button>
      </div>
    </div>
  )
}
