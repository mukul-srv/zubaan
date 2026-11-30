import { Check, Loader2, X } from 'lucide-react'
import { bilingual } from '../i18n/labels'
import { useLanguage } from '../i18n/LanguageContext'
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
  const cancel = bilingual('cancel', language)
  const toggle = bilingual(expanded ? 'hideTranscript' : 'showTranscript', language)
  const over = bilingual('conversationOver', language)
  const keep = bilingual('keepListening', language)
  const finish = bilingual('finishParse', language)

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2 px-3 pb-[max(1rem,var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))]"
      role="region"
      aria-label="Listening controls / Sunne ke controls"
    >
      {!expanded && lastWords && endingIn === null && (
        <p className="pointer-events-none max-w-[22rem] truncate rounded-full bg-black/70 px-4 py-1.5 text-sm text-white/80 backdrop-blur">
          {lastWords}
        </p>
      )}

      {endingIn !== null && (
        <div role="status" className="pointer-events-auto flex items-center gap-2 rounded-full bg-white px-2 py-1.5 pl-4 text-slate-900 shadow-xl">
          <span className="text-base font-semibold">
            {over.primary}
            {over.secondary && <span className="text-slate-500"> / {over.secondary}</span>}
          </span>
          <span className="grid size-8 place-items-center rounded-full bg-slate-900 text-sm font-bold text-white tabular-nums">{endingIn}</span>
          <button
            type="button"
            onClick={onKeepListening}
            className="min-h-10 rounded-full bg-amber-400 px-3 text-sm font-bold text-slate-900"
            aria-label={`${keep.primary}${keep.secondary ? ` / ${keep.secondary}` : ''}`}
          >
            {keep.primary}
          </button>
        </div>
      )}

      <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-black p-1.5 shadow-2xl ring-1 shadow-black/70 ring-white/15">
        <button
          type="button"
          onClick={onCancel}
          disabled={finishing}
          className="grid size-12 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-40"
          aria-label={`${cancel.primary}${cancel.secondary ? ` / ${cancel.secondary}` : ''}`}
        >
          <X className="size-5" strokeWidth={2.5} />
        </button>

        <button
          type="button"
          onClick={onToggleExpanded}
          aria-expanded={expanded}
          aria-label={`${toggle.primary}${toggle.secondary ? ` / ${toggle.secondary}` : ''}`}
          className="flex min-h-12 items-center gap-2 rounded-full px-2 hover:bg-white/5"
        >
          <span className="flex items-center gap-1 text-[11px] font-bold tracking-wider text-rose-400">
            <span className={`size-1.5 rounded-full bg-rose-500 ${active ? 'animate-pulse' : 'opacity-40'}`} aria-hidden />
            {badge}
          </span>
          <Waveform readLevel={readLevel} active={active} bars={18} color="#ffffff" className="h-7 w-28" />
          <span className="w-10 text-right font-mono text-sm text-white/80 tabular-nums" aria-label="Elapsed time">
            {clock(elapsedMs)}
          </span>
        </button>

        <button
          type="button"
          onClick={onFinish}
          disabled={finishing}
          className="grid size-12 place-items-center rounded-full bg-amber-400 text-slate-900 hover:bg-amber-300 disabled:opacity-60"
          aria-label={`Khatam karein / Finish & Parse · ${finish.primary}`}
        >
          {finishing ? <Loader2 className="size-5 animate-spin" /> : <Check className="size-6" strokeWidth={3} />}
        </button>
      </div>
    </div>
  )
}
