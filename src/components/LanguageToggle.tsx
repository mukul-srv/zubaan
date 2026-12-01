import { useEffect, useRef, type KeyboardEvent } from 'react'
import { LANGUAGE_INFO } from '../i18n/languages'
import { useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import type { Language } from '../types/pact'

interface LanguageToggleProps {
  value: Language
  onChange: (language: Language) => void
  disabled?: boolean
}

/** Indian languages, each written in its own script; a radio group with arrow-key support. */
export function LanguageToggle({ value, onChange, disabled = false }: LanguageToggleProps) {
  const activeRef = useRef<HTMLButtonElement>(null)
  const uiLanguage = useLanguage()

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }, [value])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const index = LANGUAGE_INFO.findIndex((l) => l.id === value)
    const next = LANGUAGE_INFO[(index + step + LANGUAGE_INFO.length) % LANGUAGE_INFO.length]
    onChange(next.id)
  }

  return (
    <div role="radiogroup" aria-label={t('languageGroup', uiLanguage)} onKeyDown={onKeyDown} className="grid grid-cols-2 gap-2 min-[400px]:grid-cols-3">
      {LANGUAGE_INFO.map((option) => {
        const active = option.id === value
        return (
          <button
            key={option.id}
            ref={active ? activeRef : undefined}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            lang={option.bcp47}
            aria-label={option.native === option.english ? option.english : `${option.native} (${option.english})`}
            disabled={disabled}
            onClick={() => onChange(option.id)}
            className={`min-h-12 rounded-xl border-2 border-slate-50 px-2 py-1 text-center text-base leading-tight font-extrabold transition-colors disabled:opacity-50 ${
              active ? 'bg-amber-400 text-slate-900' : 'bg-transparent text-slate-50 hover:bg-slate-800'
            }`}
          >
            {option.native}
          </button>
        )
      })}
    </div>
  )
}
