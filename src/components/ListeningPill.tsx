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
        <p aria-hidden className="pointer-events-none max-w-[min(22rem,100%)] truncate rounded-full bg-black/70 px-4 py-1.5 text-base text-white/80 backdrop-blur">
          {lastWords}
        </p>
      )}

      {endingIn !== null && (
        <div role="status" className="pointer-events-auto flex items-center gap-2 rounded-full bg-white px-2 py-1.5 pl-4 text-black shadow-xl">
          <span className="text-base font-semibold">{over.primary}</span>
          <span aria-hidden className="grid size-8 place-items-center rounded-full bg-black text-base font-bold text-white tabular-nums">{endingIn}</span>
          <button
            type="button"
            onClick={onKeepListening}
            className="min-h-12 rounded-full bg-amber-400 px-4 text-base font-bold text-slate-900"
          >
            {keep.primary}
          </button>
        </div>
      )}

      <div className="pointer-events-auto flex max-w-full items-center gap-1 rounded-full bg-black p-1.5 shadow-2xl ring-1 shadow-black/70 ring-white/15">
        <button
          type="button"
          onClick={onCancel}
          disabled={finishing}
          className="flex min-h-14 items-center gap-1 rounded-full px-3 text-base text-white/80 hover:bg-white/10 hover:text-white disabled:opacity-40"
        >
          <X className="size-5" strokeWidth={2.5} aria-hidden />
          {/* On narrow phones the cross alone, so "Done" never falls off the screen. */}
          <span className="sr-only min-[400px]:not-sr-only">{discardLabel}</span>
        </button>

        <button
          type="button"
          onClick={onToggleExpanded}
          aria-expanded={expanded}
          aria-label={`${badge} ${clock(elapsedMs)} · ${toggleLabel}`}
          className="flex min-h-12 items-center gap-2 rounded-full px-2 hover:bg-white/5"
        >
          <span className="flex items-center gap-1 text-base font-bold tracking-wider text-white">
            <span className={`size-2 rounded-full bg-white ${active ? 'animate-pulse' : 'opacity-40'}`} aria-hidden />
            {badge}
          </span>
          <Waveform readLevel={readLevel} active={active} bars={12} color="#ffffff" className="h-7 w-10 min-[380px]:w-16" />
          <span className="w-12 text-right font-mono font-medium tracking-wide text-base text-white/80 tabular-nums" aria-hidden>
            {clock(elapsedMs)}
          </span>
        </button>

        <button
          type="button"
          onClick={onFinish}
          disabled={finishing}
          className="ml-1 flex min-h-14 shrink-0 items-center gap-1 rounded-full bg-slate-900 px-4 min-[380px]:ml-4 text-base font-bold text-amber-500 hover:bg-slate-800 disabled:opacity-60"
        >
          {finishing ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Check className="size-6" strokeWidth={3} aria-hidden />}
          {doneLabel}
        </button>
      </div>
    </div>
  )
}
