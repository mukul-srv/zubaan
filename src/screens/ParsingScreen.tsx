import { BrainCircuit, Check, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Bi } from '../components/Bi'
import { useLanguage } from '../i18n/LanguageContext'
import { localize } from '../i18n/languages'
import { understandTranscript } from '../services/understanding'
import type { AppSettings, CaptureResult, ParseOutcome } from '../types/pact'

interface ParsingScreenProps {
  capture: CaptureResult
  settings: AppSettings
  onParsed: (outcome: ParseOutcome) => void
}

const STEPS = [
  { hinglish: 'Kaam pehchaan raha hai', hindi: 'काम पहचान रहा है', english: 'Identifying the trade' },
  { hinglish: 'Rakam aur hisaab dhoondh raha hai', hindi: 'रकम और हिसाब ढूँढ रहा है', english: 'Finding wage and basis' },
  { hinglish: 'Muddat aur suvidhayein', hindi: 'मुद्दत और सुविधाएँ', english: 'Duration and perks' },
  { hinglish: 'Hisaab ka din', hindi: 'हिसाब का दिन', english: 'Settlement day' },
] as const

const MIN_DISPLAY_MS = 1600

export function ParsingScreen({ capture, settings, onParsed }: ParsingScreenProps) {
  const language = useLanguage()
  const [step, setStep] = useState(0)

  useEffect(() => {
    let cancelled = false
    const ticker = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length)), MIN_DISPLAY_MS / STEPS.length)
    const minDelay = new Promise((resolve) => setTimeout(resolve, MIN_DISPLAY_MS))
    void Promise.all([understandTranscript(capture.transcript, settings), minDelay]).then(([outcome]) => {
      if (!cancelled) onParsed(outcome)
    })
    return () => {
      cancelled = true
      clearInterval(ticker)
    }
  }, [capture, settings, onParsed])

  const engineLabel = settings.llmProvider === 'none' ? 'Offline parser' : `${settings.llmProvider.toUpperCase()} AI + offline check`

  return (
    <div className="flex flex-col items-center gap-8 pt-8 text-center">
      <div className="relative grid size-32 place-items-center rounded-full bg-amber-400/15">
        <BrainCircuit className="size-16 text-amber-400" aria-hidden />
        <Loader2 className="absolute inset-0 m-auto size-32 animate-spin text-amber-400/50" strokeWidth={1} aria-hidden />
      </div>
      <Bi k="parsing" stacked className="text-2xl font-bold" />
      <ol className="flex w-full max-w-sm flex-col gap-3 text-left">
        {STEPS.map((s, i) => (
          <li
            key={s.english}
            className={`flex min-h-12 items-center gap-3 rounded-2xl px-4 text-lg ${
              i < step ? 'bg-emerald-500/10 text-emerald-200' : i === step ? 'bg-slate-800 text-slate-50' : 'text-slate-500'
            }`}
          >
            {i < step ? <Check className="size-6 shrink-0" /> : <Loader2 className={`size-6 shrink-0 ${i === step ? 'animate-spin' : ''}`} />}
            {localize(s, language)}
          </li>
        ))}
      </ol>
      <p className="text-base text-slate-400">{engineLabel}</p>
    </div>
  )
}
