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

/** Floating bottom bar: cancel · live voice bars · done. */
export function ListeningPill({
  badge,
  elapsedMs,
  readLevel,
  active,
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
      {endingIn !== null && (
        <div role="status" className="pointer-events-auto flex items-center gap-2 rounded-full bg-slate-950 px-2 py-1.5 pl-5 text-slate-50">
          <span className="text-base">{over.primary}</span>
          <span aria-hidden className="grid size-8 place-items-center rounded-full bg-slate-50 font-mono text-base text-slate-950 tabular-nums">{endingIn}</span>
          <button
            type="button"
            onClick={onKeepListening}
            className="min-h-12 rounded-full border-[1.5px] border-slate-50 bg-amber-400 px-4 font-mono text-base lowercase text-slate-50"
          >
            {keep.primary}
          </button>
        </div>
      )}

      <div className="pointer-events-auto flex w-full max-w-md flex-col items-center gap-1 rounded-[2rem] bg-slate-900/90 p-1.5 backdrop-blur">
        <button
          type="button"
          onClick={onToggleExpanded}
          aria-expanded={expanded}
          aria-label={toggleLabel}
          className="flex min-h-12 items-center gap-3 rounded-full px-4 hover:bg-slate-800"
        >
          <span className="flex items-center gap-1.5 font-mono text-base lowercase text-rose-400">
            <span className={`size-1.5 rounded-full bg-rose-500 ${active ? 'animate-pulse' : 'opacity-40'}`} aria-hidden />
            {badge}
          </span>
          <Waveform readLevel={readLevel} active={active} bars={10} color="#6f6dbd" className="h-6 w-12" />
          <span className="font-mono text-base text-slate-300 tabular-nums" aria-hidden>
            {clock(elapsedMs)}
          </span>
        </button>

        <div className="flex w-full items-stretch gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={finishing}
            className="flex min-h-14 items-center justify-center gap-1.5 rounded-full bg-slate-800 px-5 whitespace-nowrap font-mono text-base lowercase text-slate-200 hover:bg-slate-700 disabled:opacity-40"
          >
            <X className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
            {discardLabel}
          </button>
          <button
            type="button"
            onClick={onFinish}
            disabled={finishing}
            className="flex min-h-14 flex-1 items-center justify-center gap-2 rounded-full border-[1.5px] border-slate-50 bg-amber-400 px-5 font-mono text-base lowercase text-slate-50 hover:bg-amber-300 disabled:opacity-60"
          >
            {finishing ? <Loader2 className="size-5 shrink-0 animate-spin" aria-hidden /> : <Check className="size-5 shrink-0" strokeWidth={1.75} aria-hidden />}
            {doneLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
