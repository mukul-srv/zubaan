import { useEffect, useRef } from 'react'
import { LANGUAGE_INFO, languageInfo } from '../i18n/languages'
import { useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import type { Language } from '../types/pact'
import { Button } from './Button'
import { LanguageToggle } from './LanguageToggle'
import { Txt } from './ui'

/** A small radio tuning window: a scale with a needle at the current station. */
function DialIcon({ position }: { position: number }) {
  return (
    <svg viewBox="0 0 36 20" className="h-5 w-9 shrink-0" aria-hidden focusable="false">
      <rect x="1.5" y="1.5" width="33" height="17" rx="5" fill="#eadfc4" stroke="#1e1712" strokeWidth="2.5" />
      <path d="M7 12v4M11.8 14v2M16.6 12v4M21.4 14v2M26.2 12v4M31 14v2" stroke="#1e1712" strokeWidth="1.4" opacity=".7" />
      <path d={`M${7 + position * 24} 4v13`} stroke="#7a1f1a" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

function indexOf(language: Language): number {
  return Math.max(0, LANGUAGE_INFO.findIndex((l) => l.id === language))
}

/** The header's language control: the tuning dial showing the station the app is tuned to, in its own script. */
export function TuningDialButton({ onOpen, disabled }: { onOpen: () => void; disabled: boolean }) {
  const language = useLanguage()
  const info = languageInfo(language)
  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={disabled}
      className="flex min-h-12 items-center gap-2 rounded-xl border-2 border-slate-50 px-2.5 text-slate-50 disabled:opacity-40"
      aria-label={`${t('languageButton', language)}: ${info.native}`}
    >
      <DialIcon position={indexOf(language) / (LANGUAGE_INFO.length - 1)} />
      <span lang={info.bcp47} className="sr-only text-sm font-extrabold min-[380px]:not-sr-only">
        {info.native}
      </span>
    </button>
  )
}

/** The sheet of 14 stations, each written in its own script, under a tuning scale. */
export function TuningSheet({ onPick, onClose }: { onPick: (language: Language) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const language = useLanguage()
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])
  const at = indexOf(language) / (LANGUAGE_INFO.length - 1)
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="language-title"
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl border-t-2 border-slate-50 bg-slate-900 p-0 text-slate-50 backdrop:bg-black/60 sm:m-auto sm:max-w-md sm:rounded-2xl sm:border-2"
    >
      <div className="flex flex-col gap-4 p-5 pb-[max(1.25rem,var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))]">
        <h2 id="language-title" className="display text-2xl">
          <Txt k="chooseLanguage" />
        </h2>
        <div aria-hidden className="relative h-9 rounded-lg border-2 border-slate-50 bg-[#eadfc4]">
          <div className="absolute inset-x-2 bottom-1.5 h-3 opacity-60 [background:repeating-linear-gradient(90deg,#1e1712_0_2px,transparent_2px_9px)]" />
          <div className="absolute inset-y-0 left-3 right-3">
            <div className="absolute -inset-y-1 w-1 -translate-x-1/2 rounded-full bg-amber-400 transition-[left] duration-300 motion-reduce:transition-none" style={{ left: `${at * 100}%` }} />
          </div>
        </div>
        <LanguageToggle value={language} onChange={onPick} />
        <Button variant="secondary" block onClick={onClose}>
          <Txt k="close" />
        </Button>
      </div>
    </dialog>
  )
}
