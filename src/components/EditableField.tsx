import { Check, Pencil, Volume2, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import { usePrefs } from './prefs'
import { bilingual, type LabelKey } from '../i18n/labels'
import { synthesisLang } from '../i18n/languages'
import { t } from '../i18n/ui'
import { speak } from '../services/speech/synthesis'

interface EditableFieldProps {
  labelKey: LabelKey
  /** Picture for the term (shown before the label), so the row can be recognised without reading. */
  icon?: ReactNode
  display: string | null
  missing: boolean
  mandatory?: boolean
  initialValue: string
  inputMode?: 'text' | 'numeric'
  suggestions?: readonly string[]
  validate?: (value: string) => boolean
  onSave: (value: string) => void
  renderEditor?: (close: () => void) => ReactNode
}

/** A tap-to-edit term row on the draft pact. Missing terms are flagged in amber. */
export function EditableField({
  labelKey,
  icon,
  display,
  missing,
  mandatory = false,
  initialValue,
  inputMode = 'text',
  suggestions = [],
  validate = (v) => v.trim().length > 0,
  onSave,
  renderEditor,
}: EditableFieldProps) {
  const language = useLanguage()
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(initialValue)
  const lbl = bilingual(labelKey, language)
  const notSaid = t('notSaidYet', language)
  const { showEnglish } = usePrefs()
  const id = `field-${labelKey}`
  const spoken = `${lbl.primary}: ${display ?? notSaid}`

  const rowButton = useRef<HTMLButtonElement>(null)
  const wasEditing = useRef(false)
  // Keyboard and switch users land back on the row they edited instead of the top of the page.
  useEffect(() => {
    if (wasEditing.current && !editing) rowButton.current?.focus()
    wasEditing.current = editing
  }, [editing])

  const open = () => {
    setValue(initialValue)
    setEditing(true)
  }
  const close = () => setEditing(false)
  const commit = (next: string) => {
    if (!validate(next)) return
    onSave(next.trim())
    setEditing(false)
  }

  return (
    <div className={`rounded-2xl ${missing ? 'border-2 border-dashed border-amber-600 bg-amber-200/80' : ''}`}>
      {!editing ? (
        <div className="flex items-center">
        <button
          type="button"
          onClick={() => void speak(spoken, { lang: synthesisLang(language) })}
          className="grid size-12 shrink-0 place-items-center"
          aria-label={`${t('hear', language)}: ${lbl.primary}`}
        >
          <Volume2 className="size-5" aria-hidden />
        </button>
        <button ref={rowButton} type="button" onClick={open} className="flex min-h-16 w-full items-center gap-3 px-3 py-2 text-left">
          {icon}
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold tracking-wide text-amber-800 uppercase">
              {lbl.primary}
{showEnglish && lbl.secondary ? ` / ${lbl.secondary}` : ''}
              {mandatory && missing && <span className="ml-1 text-rose-700">*</span>}
            </span>
            {missing ? (
              <span className="block text-lg font-bold text-amber-900 italic">{notSaid}</span>
            ) : (
              <span className="block text-xl font-bold break-words text-stone-900">{display}</span>
            )}
          </span>
          <span className={`grid size-12 shrink-0 place-items-center rounded-xl ${missing ? 'bg-amber-500 text-stone-900' : 'text-stone-500'}`}>
            <Pencil className="size-5" aria-hidden />
            <span className="sr-only">{t('change', language)}</span>
          </span>
        </button>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-2xl bg-white/70 p-3">
          <label htmlFor={id} className="text-sm font-bold tracking-wide text-amber-800 uppercase">
            {lbl.primary}
{showEnglish && lbl.secondary ? ` / ${lbl.secondary}` : ''}
          </label>
          {renderEditor ? (
            renderEditor(close)
          ) : (
            <>
              <div className="flex gap-2">
                <input
                  id={id}
                  aria-invalid={!validate(value)}
                  aria-describedby={validate(value) ? undefined : `${id}-error`}
                  autoFocus
                  value={value}
                  inputMode={inputMode}
                  onChange={(e) => setValue(e.target.value)}
                  onKeyDown={(e) => {
                    // preventDefault: focus returns to the row button, which must not receive this Enter as a click.
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      commit(value)
                    }
                    if (e.key === 'Escape') {
                      e.preventDefault()
                      close()
                    }
                  }}
                  className="min-h-12 min-w-0 flex-1 rounded-xl border-2 border-stone-400 bg-white px-3 text-lg font-semibold text-stone-900 focus:border-amber-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => commit(value)}
                  disabled={!validate(value)}
                  className="grid size-12 shrink-0 place-items-center rounded-xl bg-emerald-600 text-white disabled:opacity-40"
                  aria-label={t('save', language)}
                >
                  <Check className="size-6" />
                </button>
                <button
                  type="button"
                  onClick={close}
                  className="grid size-12 shrink-0 place-items-center rounded-xl bg-stone-300 text-stone-800"
                  aria-label={t('cancel', language)}
                >
                  <X className="size-6" />
                </button>
              </div>
              {!validate(value) && (
                <p id={`${id}-error`} className="text-base font-semibold">
                  {t(inputMode === 'numeric' ? 'invalidAmount' : 'required', language)}
                </p>
              )}
              {suggestions.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => commit(s)}
                      className="min-h-12 rounded-full border-2 border-amber-600/60 bg-amber-100 px-4 text-base font-semibold text-stone-800 hover:bg-amber-200"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
