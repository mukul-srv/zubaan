import { Volume2 } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { synthesisLang } from '../i18n/languages'
import { useLanguage } from '../i18n/LanguageContext'
import { t, tEnglish, type UiKey } from '../i18n/ui'
import { cancelSpeech, speak } from '../services/speech/synthesis'
import { Button } from './Button'
import { usePrefs } from './prefs'

/** Localised text; adds the English line underneath only when "show English too" is on. */
export function Txt({ k, vars, block = false }: { k: UiKey; vars?: Record<string, string | number>; block?: boolean }) {
  const language = useLanguage()
  const { showEnglish } = usePrefs()
  const primary = t(k, language, vars)
  const english = tEnglish(k, vars)
  if (!showEnglish || language === 'english' || english === primary) return <>{primary}</>
  return block ? (
    <>
      <span className="block">{primary}</span>
      <span className="block" lang="en">
        {english}
      </span>
    </>
  ) : (
    <>
      {primary} <span lang="en">({english})</span>
    </>
  )
}

/** The page's one h1. Focused when the screen appears so screen readers land on it. */
export function ScreenHeading({ children, id }: { children: ReactNode; id?: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [])
  return (
    <h1 ref={ref} id={id} tabIndex={-1} className="text-[1.75rem] leading-tight font-extrabold text-amber-400 outline-none">
      {children}
    </h1>
  )
}

/** Step indicator: 1 Speak · 2 Check · 3 Done. */
export function Steps({ current }: { current: 1 | 2 | 3 }) {
  const language = useLanguage()
  const keys: UiKey[] = ['step1', 'step2', 'step3']
  return (
    <nav aria-label={t('stepsLabel', language)}>
      <p className="sr-only">{t('stepOf', language, { n: current })}</p>
      <ol className="flex justify-between gap-2">
        {keys.map((key, i) => (
          <li key={key} aria-current={i + 1 === current ? 'step' : undefined} className={`flex-1 border-b-4 pb-1 text-center ${i + 1 === current ? 'border-amber-400 font-bold' : 'border-transparent text-slate-400'}`}>
            {i + 1}. {i + 1 < current ? '✓ ' : ''}
            <Txt k={key} />
          </li>
        ))}
      </ol>
    </nav>
  )
}

/** Speaks a piece of text in the current language. */
export function SpeakButton({ text, label = 'hear', slow = false }: { text: string; label?: UiKey; slow?: boolean }) {
  const language = useLanguage()
  const { speechRate } = usePrefs()
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  // Leaving the screen (or the step) stops what this button started, so it never talks over the next one.
  useEffect(
    () => () => {
      if (busyRef.current) cancelSpeech()
    },
    [],
  )
  return (
    <Button
      variant="secondary"
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        busyRef.current = true
        cancelSpeech()
        await speak(text, { lang: synthesisLang(language), rate: slow ? Math.max(0.6, speechRate - 0.3) : speechRate })
        busyRef.current = false
        setBusy(false)
      }}
      icon={<Volume2 className="size-5" aria-hidden />}
    >
      <Txt k={label} />
    </Button>
  )
}

/** Modal confirmation with the safe choice focused first. */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: {
  title: string
  body: string
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const safeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    safeRef.current?.focus()
    // Give focus back to whatever opened the dialog.
    return () => opener?.focus?.()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
      className="m-auto w-full max-w-md border-[3px] border-amber-400 bg-slate-900 p-0 text-slate-50 shadow-[6px_6px_0_#14163f] backdrop:bg-black/70"
    >
      <div className="flex flex-col gap-4 p-5">
        <h2 id="confirm-title" className="text-xl font-bold">
          {title}
        </h2>
        <p id="confirm-body">{body}</p>
        <div className="flex flex-col gap-3">
          <Button ref={safeRef} variant="secondary" size="lg" block onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant="danger" block onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  )
}

/** Destructive action that needs a deliberate ~1.5 s press (mouse, touch, or holding Enter/Space). */
export function HoldButton({
  label,
  onHold,
  confirmTitle,
  confirmBody,
  confirmLabel,
  cancelLabel,
  ms = 1500,
}: {
  label: string
  onHold: () => void
  /** A short press (or Enter / switch) opens this confirmation instead, for people who cannot hold. */
  confirmTitle: string
  confirmBody: string
  confirmLabel: string
  cancelLabel: string
  ms?: number
}) {
  const [progress, setProgress] = useState(0)
  const [confirming, setConfirming] = useState(false)
  const held = useRef(false)
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const start = () => {
    if (timer.current) return
    let elapsed = 0
    timer.current = setInterval(() => {
      elapsed += 50
      const p = Math.min(1, elapsed / ms)
      setProgress(p)
      if (p >= 1) {
        held.current = true
        stop()
        onHold()
      }
    }, 50)
  }
  const stop = () => {
    if (timer.current) clearInterval(timer.current)
    timer.current = null
    setProgress(0)
  }
  useEffect(() => stop, [])
  return (
    <Button
      variant="danger"
      size="lg"
      block
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onClick={() => {
        if (held.current) {
          held.current = false
          return
        }
        setConfirming(true)
      }}
    >
      {label} {progress > 0 ? `${Math.round(progress * 100)}%` : ''}
      {confirming && (
        <ConfirmDialog
          title={confirmTitle}
          body={confirmBody}
          confirmLabel={confirmLabel}
          cancelLabel={cancelLabel}
          onConfirm={() => {
            setConfirming(false)
            onHold()
          }}
          onCancel={() => setConfirming(false)}
        />
      )}
    </Button>
  )
}

/** Live region for screen-reader announcements; one per app. */
export function Announcer({ message }: { message: string }) {
  return (
    <p role="status" aria-live="polite" className="sr-only">
      {message}
    </p>
  )
}
