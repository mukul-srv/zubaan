import { useEffect, useRef } from 'react'
import { LANGUAGE_INFO } from '../i18n/languages'
import type { Language } from '../types/pact'

interface LanguageToggleProps {
  value: Language
  onChange: (language: Language) => void
  disabled?: boolean
}

/** Scrollable chip row of Indian languages, each written in its own script. */
export function LanguageToggle({ value, onChange, disabled = false }: LanguageToggleProps) {
  const activeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [value])

  return (
    <div
      role="radiogroup"
      aria-label="Bhasha / Language"
      className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {LANGUAGE_INFO.map((option) => {
        const active = option.id === value
        return (
          <button
            key={option.id}
            ref={active ? activeRef : undefined}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={option.native === option.english ? option.english : `${option.native} (${option.english})`}
            disabled={disabled}
            onClick={() => onChange(option.id)}
            className={`min-h-12 shrink-0 snap-center rounded-full border-2 px-4 text-base font-semibold whitespace-nowrap transition-colors disabled:opacity-50 ${
              active ? 'border-amber-400 bg-amber-400 text-slate-900' : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-slate-500'
            }`}
          >
            {option.native}
          </button>
        )
      })}
    </div>
  )
}
