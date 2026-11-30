import { bilingual, type LabelKey } from '../i18n/labels'
import { useLanguage } from '../i18n/LanguageContext'
import { usePrefs } from './prefs'

interface BiProps {
  k: LabelKey
  className?: string
  secondaryClassName?: string
  stacked?: boolean
}

/** Renders a bilingual label, e.g. "Samjhauta / Agreement". */
export function Bi({ k, className = '', secondaryClassName = 'opacity-70 font-normal', stacked = false }: BiProps) {
  const language = useLanguage()
  const { showEnglish } = usePrefs()
  const { primary, secondary: second } = bilingual(k, language)
  const secondary = showEnglish ? second : ''
  if (stacked) {
    return (
      <span className={`flex flex-col leading-tight ${className}`}>
        <span>{primary}</span>
        {secondary && <span className={`text-base ${secondaryClassName}`}>{secondary}</span>}
      </span>
    )
  }
  return (
    <span className={className}>
      {primary}
      {secondary && <span className={secondaryClassName}> / {secondary}</span>}
    </span>
  )
}
