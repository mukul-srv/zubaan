import { ChevronRight } from 'lucide-react'
import { formatRate, formatTimestamp } from '../i18n/format'
import { useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import type { PactMeta } from '../services/storage/local'
import type { SealedPact } from '../types/pact'
import { usePrefs } from './prefs'
import { TradeIcon } from './TermIcon'

/** One agreement in a list: who, what, how much, when, plus status tags. */
export function PactTile({ pact, meta, replacedBy, onOpen }: { pact: SealedPact; meta?: PactMeta; replacedBy?: string; onOpen: () => void }) {
  const language = useLanguage()
  const { hideAmounts } = usePrefs()
  const worker = pact.contract.worker_name ?? t('noName', language)
  const amount = hideAmounts ? t('amountHidden', language) : formatRate(pact.contract.rate_amount, pact.contract.rate_unit, pact.language)
  const tags = [
    replacedBy ? t('replacedBy', language, { id: replacedBy }) : null,
    meta?.copySentAt ? t('copySentShort', language) : t('copyNotSent', language),
  ].filter(Boolean)
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-16 w-full flex-wrap items-center gap-3 rounded-2xl border-2 border-slate-700 bg-slate-800/60 p-4 text-left hover:border-amber-400"
    >
      <TradeIcon trade={pact.contract.trade} className="size-9" />
      <span className="min-w-0 flex-1 basis-40 [overflow-wrap:break-word]">
        <span className="block text-lg font-bold">
          {worker}
          {pact.contract.employer_name ? ` ↔ ${pact.contract.employer_name}` : ''} · {pact.contract.trade}
        </span>
        <span className="block text-base">
          {amount} · {formatTimestamp(pact.createdAt, language)}
        </span>
        <span className="block text-base">#{pact.id}</span>
        {tags.map((tag) => (
          <span key={tag} className="block text-base">
            {tag}
          </span>
        ))}
      </span>
      <ChevronRight className="size-6 shrink-0" aria-hidden />
    </button>
  )
}
