import { Check, ChevronDown, ChevronUp, Loader2, X } from 'lucide-react'
import { bilingual } from '../i18n/labels'
import { useLanguage } from '../i18n/LanguageContext'
import { Bi } from './Bi'
import { Waveform } from './Waveform'

interface ListeningPillProps {
  badge: 'REC' | 'LIVE' | 'DEMO'
  elapsedMs: number
  analyser: AnalyserNode | null
  active: boolean
  synthetic: boolean
  lastWords: string
  endingIn: number | null
  expanded: boolean
  finishing: boolean
  onToggleExpanded: () => void
  onKeepListening: () => void
  onFinish: () => void
  onCancel: () => void
}

function clock(ms: number): string {
  const total = Math.floor(ms / 1000)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** Floating, Wispr-Flow-style listening pill that stays on screen for the whole hands-free session. */
export function ListeningPill({
  badge,
  elapsedMs,
  analyser,
  active,
  synthetic,
  lastWords,
  endingIn,
  expanded,
  finishing,
  onToggleExpanded,
  onKeepListening,
  onFinish,
  onCancel,
}: ListeningPillProps) {
  const language = useLanguage()
  const cancel = bilingual('cancel', language)
  const toggle = bilingual(expanded ? 'hideTranscript' : 'showTranscript', language)

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-lg flex-col gap-2 px-3 pb-[max(0.75rem,var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))]"
      role="region"
      aria-label="Listening controls / Sunne ke controls"
    >
      {endingIn !== null && (
        <div role="status" className="flex items-center gap-3 rounded-2xl border-2 border-sky-400 bg-slate-900/95 p-3 shadow-xl backdrop-blur">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sky-400 text-lg font-black text-slate-950 tabular-nums">
            {endingIn}
          </span>
          <span className="min-w-0 flex-1 text-base font-semibold text-sky-50">
            <Bi k="conversationOver" />
          </span>
          <button
            type="button"
            onClick={onKeepListening}
            className="min-h-12 shrink-0 rounded-xl border-2 border-sky-400 px-3 text-base font-bold text-sky-100"
          >
            <Bi k="keepListening" secondaryClassName="hidden" />
          </button>
        </div>
      )}

      <div className="flex items-center gap-2 rounded-full border-2 border-amber-400/70 bg-slate-950/95 p-2 pl-3 shadow-2xl shadow-black/60 backdrop-blur">
        <span className="flex shrink-0 flex-col items-center leading-none">
          <span className="flex items-center gap-1 text-xs font-black text-rose-300">
            <span className={`size-2 rounded-full bg-rose-500 ${active ? 'animate-pulse' : ''}`} aria-hidden />
            {badge}
          </span>
          <span className="mt-1 font-mono text-sm font-bold text-slate-100 tabular-nums" aria-label="Elapsed time">
            {clock(elapsedMs)}
          </span>
        </span>

        <button
          type="button"
          onClick={onToggleExpanded}
          className="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-full px-2 text-left hover:bg-slate-800"
          aria-label={`${toggle.primary} / ${toggle.secondary}`}
          aria-expanded={expanded}
        >
          <Waveform analyser={analyser} active={active} synthetic={synthetic} bars={12} className="h-8 w-16 shrink-0" />
          <span className="min-w-0 flex-1 truncate text-sm text-slate-300">{lastWords || '…'}</span>
          {expanded ? <ChevronDown className="size-5 shrink-0 text-slate-400" /> : <ChevronUp className="size-5 shrink-0 text-slate-400" />}
        </button>

        <button
          type="button"
          onClick={onCancel}
          disabled={finishing}
          className="grid size-12 shrink-0 place-items-center rounded-full text-slate-300 hover:bg-slate-800 disabled:opacity-40"
          aria-label={`${cancel.primary} / ${cancel.secondary}`}
        >
          <X className="size-6" />
        </button>
        <button
          type="button"
          onClick={onFinish}
          disabled={finishing}
          className="flex min-h-12 shrink-0 items-center gap-1 rounded-full bg-amber-400 px-4 font-bold text-slate-900 disabled:opacity-60"
          aria-label="Khatam karein / Finish & Parse"
        >
          {finishing ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-5" />}
          <span className="text-base">{language === 'english' ? 'Done' : 'Ho gaya'}</span>
        </button>
      </div>
    </div>
  )
}
