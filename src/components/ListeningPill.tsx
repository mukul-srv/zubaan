import { Check, Loader2, X } from 'lucide-react'
import { bilingual } from '../i18n/labels'
import { useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import { Waveform } from './Waveform'

interface ListeningPillProps {
  badge: 'REC' | 'LIVE' | 'DEMO'
  elapsedMs: number
  readLevel: (() => number) | null
  active: boolean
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
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/** Floating, Wispr-Flow-style capsule: cancel · live voice bars · done. */
export function ListeningPill({
  badge,
  elapsedMs,
  readLevel,
  active,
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
  const toggleLabel = t(expanded ? 'hideWords' : 'showWords', language)
  const over = bilingual('conversationOver', language)
  const keep = bilingual('keepListening', language)
  const doneLabel = t('done', language)
  const discardLabel = t('discard', language)

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2 px-3 pb-[max(1rem,var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))]"
      role="region"
      aria-label={t('listeningTitle', language)}
    >
      {!expanded && lastWords && endingIn === null && (
        <p aria-hidden className="pointer-events-none max-w-[min(22rem,100%)] truncate rounded-full bg-[#1e1712]/85 px-4 py-1.5 text-base text-[#f6f0e4] backdrop-blur">
          {lastWords}
        </p>
      )}

      {endingIn !== null && (
        <div role="status" className="pointer-events-auto flex items-center gap-2 rounded-full border-2 border-slate-50 bg-slate-950 px-2 py-1.5 pl-4 text-slate-50 shadow-xl">
          <span className="text-base font-semibold">{over.primary}</span>
          <span aria-hidden className="grid size-8 place-items-center rounded-full bg-[#1e1712] text-base font-bold text-[#f6f0e4] tabular-nums">{endingIn}</span>
          <button
            type="button"
            onClick={onKeepListening}
            className="min-h-12 rounded-full bg-amber-400 px-4 text-base font-extrabold text-slate-900"
          >
            {keep.primary}
          </button>
        </div>
      )}

      <div className="pointer-events-auto flex max-w-full items-center gap-1 rounded-full bg-[#1e1712] p-1.5 shadow-2xl ring-2 shadow-black/40 ring-[#b8893b]">
        <button
          type="button"
          onClick={onCancel}
          disabled={finishing}
          className="flex min-h-14 items-center gap-1 rounded-full px-3 text-base text-[#f6f0e4]/90 hover:bg-white/10 hover:text-white disabled:opacity-40"
        >
          <X className="size-5" strokeWidth={2.5} aria-hidden />
          {/* On narrow phones the cross alone, so "Done" never falls off the screen. */}
          <span className="sr-only min-[420px]:not-sr-only">{discardLabel}</span>
        </button>

        <button
          type="button"
          onClick={onToggleExpanded}
          aria-expanded={expanded}
          className="flex min-h-12 min-w-0 items-center gap-1 rounded-full px-1 hover:bg-white/5 min-[380px]:gap-2 min-[380px]:px-2"
        >
          <span className="flex shrink-0 items-center gap-1 text-base font-bold tracking-normal whitespace-nowrap text-[#f6f0e4] [overflow-wrap:normal] min-[380px]:tracking-wider">
            <span className={`size-2.5 rounded-full bg-emerald-500 ${active ? 'animate-pulse motion-reduce:animate-none' : 'opacity-40'}`} aria-hidden />
            {badge}
          </span>
          <Waveform readLevel={readLevel} active={active} bars={12} color="#f6f0e4" className="h-7 w-8 min-[380px]:w-16" />
          <span className="w-11 shrink-0 text-right font-mono font-medium tracking-wide text-base text-[#f6f0e4]/90 tabular-nums">{clock(elapsedMs)}</span>
          <span className="sr-only">{toggleLabel}</span>
        </button>

        <button
          type="button"
          onClick={onFinish}
          disabled={finishing}
          className="ml-1 flex min-h-14 shrink-0 items-center gap-1 rounded-full bg-amber-400 px-4 min-[380px]:ml-4 text-base font-extrabold text-slate-900 hover:bg-amber-300 disabled:opacity-60"
        >
          {finishing ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Check className="size-6" strokeWidth={3} aria-hidden />}
          {doneLabel}
        </button>
      </div>
    </div>
  )
}
