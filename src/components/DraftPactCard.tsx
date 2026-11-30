import { Plus, ScrollText, X } from 'lucide-react'
import { useState } from 'react'
import { RATE_UNIT_LABELS, RATE_UNIT_OPTIONS, formatRupees, rateUnitLabel } from '../i18n/format'
import { localize, type Localized } from '../i18n/languages'
import { useLanguage } from '../i18n/LanguageContext'
import { bilingual } from '../i18n/labels'
import { isFieldMissing, type FieldEdit } from '../machine/pactMachine'
import { MANDATORY_FIELDS, type PactDraft } from '../types/pact'
import { EditableField } from './EditableField'

interface DraftPactCardProps {
  draft: PactDraft
  onEdit: (edit: FieldEdit) => void
}

const DURATION_SUGGESTIONS: Localized<readonly string[]> = {
  hinglish: ['1 din', '3 din', '1 hafta', '1 mahina', 'Lagatar (mahina-dar-mahina)'],
  hindi: ['1 दिन', '3 दिन', '1 हफ़्ता', '1 महीना', 'लगातार (महीने-दर-महीने)'],
  english: ['1 day', '3 days', '1 week', '1 month', 'Ongoing (month-to-month)'],
}

const SETTLEMENT_SUGGESTIONS: Localized<readonly string[]> = {
  hinglish: ['Roz shaam (rozana)', 'Har Shanivar', 'Kaam khatam hone par', 'Har mahine ki 1 tareekh'],
  hindi: ['रोज़ शाम', 'हर शनिवार', 'काम पूरा होने पर', 'हर महीने की 1 तारीख'],
  english: ['Every evening (daily)', 'Every Saturday', 'On job completion', '1st of every month'],
}

const isMandatory = (field: keyof PactDraft) => (MANDATORY_FIELDS as readonly string[]).includes(field)

function PerksEditor({ perks, onChange }: { perks: string[]; onChange: (perks: string[]) => void }) {
  const language = useLanguage()
  const [value, setValue] = useState('')
  const lbl = bilingual('perks', language)
  const add = bilingual('addPerk', language)
  const submit = () => {
    const perk = value.trim()
    if (!perk) return
    onChange([...new Set([...perks, perk])])
    setValue('')
  }
  return (
    <div className="px-3 py-2">
      <span className="block text-sm font-bold tracking-wide text-amber-800 uppercase">
        {lbl.primary} / {lbl.secondary}
      </span>
      <ul className="mt-2 flex flex-wrap gap-2">
        {perks.length === 0 && <li className="text-base text-stone-500">—</li>}
        {perks.map((perk) => (
          <li key={perk} className="flex min-h-12 items-center gap-1 rounded-full bg-emerald-700/15 pl-4 text-base font-semibold text-emerald-900">
            {perk}
            <button
              type="button"
              onClick={() => onChange(perks.filter((p) => p !== perk))}
              className="grid size-12 place-items-center rounded-full hover:bg-emerald-700/20"
              aria-label={`Remove ${perk}`}
            >
              <X className="size-5" />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-2">
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder={`${add.primary} / ${add.secondary}`}
          aria-label={`${add.primary} / ${add.secondary}`}
          className="min-h-12 min-w-0 flex-1 rounded-xl border-2 border-stone-300 bg-white/80 px-3 text-base text-stone-900 placeholder:text-stone-500 focus:border-amber-600 focus:outline-none"
        />
        <button
          type="button"
          onClick={submit}
          className="grid size-12 shrink-0 place-items-center rounded-xl bg-stone-800 text-amber-300"
          aria-label={`${add.primary} / ${add.secondary}`}
        >
          <Plus className="size-6" />
        </button>
      </div>
    </div>
  )
}

/** The physical-looking "Kaccha Chittha" (draft pact) with tap-to-edit terms. */
export function DraftPactCard({ draft, onEdit }: DraftPactCardProps) {
  const language = useLanguage()
  const title = bilingual('draftPact', language)
  const textField = (field: 'worker_name' | 'employer_name' | 'trade' | 'duration' | 'settlement_day') => ({
    display: draft[field],
    missing: isFieldMissing(draft, field),
    mandatory: isMandatory(field),
    initialValue: draft[field] ?? '',
    onSave: (value: string) => onEdit({ field, value }),
  })

  return (
    <article className="paper relative -rotate-[0.6deg] overflow-hidden rounded-3xl p-3 text-stone-900 shadow-2xl shadow-black/50">
      <div className="pointer-events-none absolute -right-4 top-24 rotate-12 rounded-lg border-4 border-rose-700/30 px-4 py-1 text-3xl font-black tracking-widest text-rose-700/30" aria-hidden>
        DRAFT
      </div>
      <header className="flex items-center gap-2 border-b-2 border-dashed border-amber-700/40 px-3 pb-3 pt-1">
        <ScrollText className="size-7 text-amber-800" aria-hidden />
        <h2 className="text-2xl font-black">
          {title.primary} <span className="text-lg font-semibold text-amber-800">/ {title.secondary}</span>
        </h2>
      </header>

      <div className="mt-2 flex flex-col gap-1">
        <EditableField labelKey="trade" {...textField('trade')} />
        <EditableField
          labelKey="rate"
          display={draft.rate_amount !== null ? formatRupees(draft.rate_amount) : null}
          missing={isFieldMissing(draft, 'rate_amount')}
          mandatory
          initialValue={draft.rate_amount !== null ? String(draft.rate_amount) : ''}
          inputMode="numeric"
          validate={(v) => /^\d{1,7}$/.test(v.replace(/[,₹\s]/g, '')) && Number(v.replace(/[,₹\s]/g, '')) > 0}
          onSave={(v) => onEdit({ field: 'rate_amount', value: Number(v.replace(/[,₹\s]/g, '')) })}
        />
        <EditableField
          labelKey="rateUnit"
          display={draft.rate_unit ? rateUnitLabel(draft.rate_unit, language) : null}
          missing={isFieldMissing(draft, 'rate_unit')}
          mandatory
          initialValue={draft.rate_unit ?? ''}
          onSave={() => undefined}
          renderEditor={(close) => (
            <div className="grid grid-cols-1 gap-2">
              {RATE_UNIT_OPTIONS.map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => {
                    onEdit({ field: 'rate_unit', value: unit })
                    close()
                  }}
                  className={`min-h-12 rounded-xl border-2 px-4 text-left text-lg font-semibold ${
                    draft.rate_unit === unit ? 'border-emerald-700 bg-emerald-100' : 'border-stone-300 bg-white'
                  }`}
                >
                  {rateUnitLabel(unit, language)} <span className="text-stone-500">/ {RATE_UNIT_LABELS[unit].english}</span>
                </button>
              ))}
            </div>
          )}
        />
        <EditableField labelKey="duration" suggestions={localize(DURATION_SUGGESTIONS, language)} {...textField('duration')} />
        <EditableField labelKey="settlement" suggestions={localize(SETTLEMENT_SUGGESTIONS, language)} {...textField('settlement_day')} />
        <PerksEditor perks={draft.perks} onChange={(perks) => onEdit({ field: 'perks', value: perks })} />
        <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          <EditableField labelKey="worker" {...textField('worker_name')} />
          <EditableField labelKey="employer" {...textField('employer_name')} />
        </div>
      </div>
    </article>
  )
}
