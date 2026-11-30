import { ChevronRight, FileCheck2, Mic, MicOff, PlayCircle } from 'lucide-react'
import { useState } from 'react'
import { Bi } from '../components/Bi'
import { Button } from '../components/Button'
import { DEMO_PRESETS, presetTitle, type PresetId } from '../data/presets'
import { formatRate, formatTimestamp } from '../i18n/format'
import { useLanguage } from '../i18n/LanguageContext'
import type { SealedPact } from '../types/pact'

interface IdleScreenProps {
  demoMode: boolean
  speechSupported: boolean
  pacts: SealedPact[]
  onRecord: () => void
  onDemo: (presetId: PresetId) => void
  onOpenPact: (pact: SealedPact) => void
}

export function IdleScreen({ demoMode, speechSupported, pacts, onRecord, onDemo, onOpenPact }: IdleScreenProps) {
  const language = useLanguage()
  const [presetId, setPresetId] = useState<PresetId>('painting')
  const micDisabled = demoMode || !speechSupported

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col items-center gap-5 pt-4 text-center">
        <div className="relative grid place-items-center">
          {!micDisabled && <span className="pulse-ring absolute inset-0 rounded-full bg-amber-400/40" aria-hidden />}
          <button
            type="button"
            onClick={onRecord}
            className={`relative grid size-44 place-items-center rounded-full shadow-2xl transition-transform active:scale-95 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-amber-300 ${
              micDisabled ? 'bg-slate-700 text-slate-300' : 'bg-amber-400 text-slate-900 shadow-amber-500/30'
            }`}
            aria-label="Baatcheet record karein / Record conversation"
          >
            {micDisabled ? <MicOff className="size-20" strokeWidth={2.2} /> : <Mic className="size-20" strokeWidth={2.2} />}
          </button>
        </div>
        <Bi k="startRecording" stacked className="text-2xl font-bold text-slate-50" />
        <p className="max-w-sm text-base text-slate-300">
          {language === 'english'
            ? 'Place the phone between worker and employer and talk naturally about the work, wage, duration and payment day.'
            : language === 'hindi'
              ? 'फ़ोन को कारीगर और मालिक के बीच रखें और काम, मज़दूरी, मुद्दत और हिसाब के दिन पर आराम से बात करें।'
              : 'Phone ko karigar aur malik ke beech rakhein aur kaam, mazdoori, muddat aur hisaab ke din par aaram se baat karein.'}
        </p>
        {micDisabled && (
          <Button variant="secondary" onClick={onRecord} icon={<Mic className="size-5" />}>
            Mic dobara try karein / Retry mic
          </Button>
        )}
      </section>

      <section
        className={`rounded-3xl border-2 p-5 ${demoMode ? 'border-amber-400 bg-amber-400/10' : 'border-slate-700 bg-slate-800/60'}`}
        aria-labelledby="demo-heading"
      >
        <h2 id="demo-heading" className="flex items-center gap-2 text-lg font-bold">
          <PlayCircle className="size-6 text-amber-400" aria-hidden />
          {demoMode ? <Bi k="demoMode" /> : <Bi k="demo" />}
        </h2>
        <label htmlFor="preset" className="sr-only">
          Demo scenario
        </label>
        <select
          id="preset"
          value={presetId}
          onChange={(e) => setPresetId(e.target.value as PresetId)}
          className="mt-4 min-h-14 w-full rounded-2xl border-2 border-slate-600 bg-slate-900 px-4 text-lg font-semibold text-slate-50 focus:border-amber-400 focus:outline-none"
        >
          {DEMO_PRESETS.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {presetTitle(preset, language)} — {preset.subtitle}
            </option>
          ))}
        </select>
        <Button block size="lg" className="mt-4" onClick={() => onDemo(presetId)} icon={<PlayCircle className="size-6" />}>
          <Bi k="runDemo" />
        </Button>
      </section>

      {pacts.length > 0 && (
        <section aria-labelledby="history-heading">
          <h2 id="history-heading" className="mb-3 text-lg font-bold">
            <Bi k="history" />
          </h2>
          <ul className="flex flex-col gap-3">
            {pacts.slice(0, 8).map((pact) => (
              <li key={pact.id}>
                <button
                  type="button"
                  onClick={() => onOpenPact(pact)}
                  className="flex min-h-16 w-full items-center gap-3 rounded-2xl border-2 border-slate-700 bg-slate-800/60 p-4 text-left hover:border-amber-400"
                >
                  <FileCheck2 className="size-7 shrink-0 text-emerald-400" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-mono text-base font-bold text-amber-300">#{pact.id}</span>
                    <span className="block truncate text-base text-slate-200">
                      {pact.contract.trade} · {formatRate(pact.contract.rate_amount, pact.contract.rate_unit, pact.language)}
                    </span>
                    <span className="block text-base text-slate-400">{formatTimestamp(pact.createdAt, language)}</span>
                  </span>
                  <ChevronRight className="size-6 shrink-0 text-slate-400" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
