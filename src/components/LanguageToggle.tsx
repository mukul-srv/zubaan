import { LANGUAGE_OPTIONS } from '../i18n/labels'
import type { Language } from '../types/pact'

interface LanguageToggleProps {
  value: Language
  onChange: (language: Language) => void
  disabled?: boolean
}

export function LanguageToggle({ value, onChange, disabled = false }: LanguageToggleProps) {
  return (
    <div role="radiogroup" aria-label="Bhasha / Language" className="grid grid-cols-3 gap-1 rounded-2xl bg-slate-800 p-1">
      {LANGUAGE_OPTIONS.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={`min-h-12 rounded-xl px-2 text-base font-semibold transition-colors disabled:opacity-50 ${
              active ? 'bg-amber-400 text-slate-900' : 'text-slate-200 hover:bg-slate-700'
            }`}
          >
            {option.short}
          </button>
        )
      })}
    </div>
  )
}
