import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { DraftPactCard } from '../components/DraftPactCard'
import { InsightsPanel } from '../components/InsightsPanel'
import { ConfirmDialog, ScreenHeading, Steps, Txt } from '../components/ui'
import { usePrefs } from '../components/prefs'
import { buildReadbackWithUnclear, fieldLabel, formatRate, rateUnitLabel } from '../i18n/format'
import { languageInfo, synthesisLang } from '../i18n/languages'
import { useLanguage } from '../i18n/LanguageContext'
import { useSunnuState } from '../mascot/sunnuStore'
import { t } from '../i18n/ui'
import { isFieldMissing, missingMandatory, reviewReady, unresolved, settlementDecided, type FieldEdit, type ReviewData } from '../machine/pactMachine'
import { cancelSpeech, isSynthesisSupported, speak } from '../services/speech/synthesis'
import { getRecording } from '../services/storage/audioStore'
import type { DraftField, PactContract, PactDraft, RateUnit } from '../types/pact'

interface CheckScreenProps {
  review: ReviewData
  onEdit: (edit: FieldEdit) => void
  onSettlementLater: (on: boolean) => void
  onChooseAmount: (value: number) => void
  onProceed: () => void
  onDiscard: () => void
}

const DIFF_FIELDS: DraftField[] = ['trade', 'rate_amount', 'duration', 'settlement_day', 'perks', 'worker_name', 'employer_name']

function show(field: DraftField, value: PactDraft | PactContract, language: Parameters<typeof formatRate>[2]): string {
  if (field === 'rate_amount') return formatRate(value.rate_amount, value.rate_unit, language) ?? '—'
  const v = value[field]
  return Array.isArray(v) ? v.join(', ') || '—' : v === null || v === undefined || v === '' ? '—' : String(v)
}

/** Step 2a: hear what was understood and fix it. Agreeing happens on the next screen. */
export function CheckScreen({ review, onEdit, onSettlementLater, onChooseAmount, onProceed, onDiscard }: CheckScreenProps) {
  const language = useLanguage()
  const { speechRate } = usePrefs()
  const { draft, insights, engine, tier, settlementLater, amountConflict, capture, renewOf, source } = review
  const [speaking, setSpeaking] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const pending = unresolved(review)
  const pendingReadback = [...pending]
  if (!settlementDecided(draft, settlementLater) && !pending.includes('settlement_day')) pendingReadback.push('settlement_day')
  const readback = buildReadbackWithUnclear(draft, language, insights.unclear, pendingReadback)
  const latest = useRef(readback)
  useEffect(() => {
    latest.current = readback
  })

  const readAloud = useCallback(
    async (rate: number) => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setSpeaking(true)
      await speak(latest.current, { lang: synthesisLang(language), rate, signal: controller.signal })
      if (!controller.signal.aborted) setSpeaking(false)
    },
    [language],
  )

  useEffect(() => {
    void readAloud(speechRate)
    return () => {
      abortRef.current?.abort()
      cancelSpeech()
    }
  }, [readAloud, speechRate])

  useEffect(() => {
    let url: string | null = null
    if (capture.recordingId) {
      void getRecording(capture.recordingId).then((blob) => {
        if (blob) {
          url = URL.createObjectURL(blob)
          setAudioUrl(url)
        }
      })
    }
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [capture.recordingId])

  // Sunnu waits small beside the terms; he frowns while two amounts conflict.
  useSunnuState(amountConflict ? 'concern' : 'attend')

  const missing = missingMandatory(draft)
  const needsSettlement = !settlementDecided(draft, settlementLater)
  const ready = reviewReady(review)
  const blockers = [
    ...pending.filter((f) => !missing.includes(f) && !(f === 'settlement_day' && needsSettlement)).map((f) => fieldLabel(f, language)),
    ...(amountConflict ? [t('conflictBlocker', language)] : []),
    ...missing.map((f) => fieldLabel(f, language)),
    ...(needsSettlement ? [fieldLabel('settlement_day', language)] : []),
  ]
  const namesMissing = isFieldMissing(draft, 'worker_name') || isFieldMissing(draft, 'employer_name')
  const partyLanguages = [...new Set(Object.values(review.recordingConsent?.languages ?? {}))].filter((l) => l !== language)
  const wageLooksHigh =
    draft.rate_amount !== null &&
    ((draft.rate_unit === 'per_day' && draft.rate_amount > 5000) ||
      (draft.rate_unit === 'per_month' && draft.rate_amount > 150000) ||
      draft.rate_amount > 1000000)
  const advanceMentioned =
    /\b(advance|adwans|peshgi|bayana)\b|एडवांस|अग्रिम|बयाना/i.test(draft.raw_transcript) && !draft.perks.some((p) => /advance|एडवांस|अग्रिम|peshgi/i.test(p))
  const diffs = renewOf ? DIFF_FIELDS.filter((f) => show(f, renewOf.contract, language) !== show(f, draft, language)) : []

  return (
    <div className="flex flex-col gap-5 pb-40">
      <Steps current={2} />
      <ScreenHeading>
        <Txt k="checkTitle" />
      </ScreenHeading>
      {source === 'demo' && (
        <p className="text-base font-semibold">
          <Txt k="practiceBanner" />
        </p>
      )}
      <p className="text-lg">
        <Txt k="checkHint" />
      </p>

      <section aria-labelledby="readback-heading" className="flex flex-col gap-3">
        <h2 id="readback-heading" className="sr-only">
          <Txt k="hear" />
        </h2>
        <p className="rounded-r-xl border-l-[5px] border-amber-400 bg-slate-950 px-3 py-2 text-xl leading-relaxed font-bold">{readback}</p>
        {isSynthesisSupported() && partyLanguages.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {partyLanguages.map((lang) => (
              <Button
                key={lang}
                variant="secondary"
                disabled={speaking}
                onClick={() => void speak(buildReadbackWithUnclear(draft, lang, insights.unclear, pendingReadback), { lang: synthesisLang(lang), rate: speechRate })}
              >
                {t('hearIn', language, { lang: languageInfo(lang).native })}
              </Button>
            ))}
          </div>
        )}
        {isSynthesisSupported() && (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => void readAloud(speechRate)} disabled={speaking}>
              <Txt k="hearAgain" />
            </Button>
            <Button variant="secondary" onClick={() => void readAloud(Math.max(0.6, speechRate - 0.3))} disabled={speaking}>
              <Txt k="hearSlow" />
            </Button>
          </div>
        )}
      </section>

      {renewOf && (
        <section aria-labelledby="diff-heading">
          <h2 id="diff-heading" className="text-lg font-bold">
            <Txt k="renewDiff" vars={{ id: renewOf.id }} />
          </h2>
          <ul className="flex flex-col gap-1">
            {diffs.length === 0 ? (
              <li>—</li>
            ) : (
              diffs.map((f) => (
                <li key={f} className="text-lg">
                  {fieldLabel(f, language)}: {show(f, renewOf.contract, language)} → <strong>{show(f, draft, language)}</strong>
                </li>
              ))
            )}
          </ul>
        </section>
      )}

      {amountConflict && (
        <section aria-labelledby="conflict-heading" role="group" className="flex flex-col gap-3">
          <h2 id="conflict-heading" className="text-xl font-bold">
            <Txt k="conflictTitle" />
          </h2>
          <p className="text-lg">
            <Txt k="conflictHint" />
          </p>
          {amountConflict.map((option) => (
            <Button key={option.value} size="lg" block variant="secondary" onClick={() => onChooseAmount(option.value)}>
              <span className="flex flex-col">
                <span>{formatRate(option.value, null, language)}</span>
                <span className="text-base">{t('conflictHeardAt', language, { quote: option.quote })}</span>
              </span>
            </Button>
          ))}
        </section>
      )}

      <InsightsPanel engine={engine} tier={tier} insights={insights} />

      <DraftPactCard draft={draft} namesLocked={source === 'mic'} onEdit={onEdit} />
      {source === 'mic' && (
        <Button variant="secondary" block onClick={() => setConfirmDiscard(true)}>
          <Txt k="restartNames" />
        </Button>
      )}

      {pending.map((field) => {
        if (isFieldMissing(draft, field) || (field === 'rate_amount' && amountConflict)) return null
        const locked = source === 'mic' && (field === 'worker_name' || field === 'employer_name')
        if (locked && (namesMissing || draft.worker_name?.trim().toLowerCase() === draft.employer_name?.trim().toLowerCase())) return null
        const options = locked ? [draft[field]] : [draft[field], review.evidence?.[field]?.alternative]
        return options.map((value) => {
          if (value === undefined || value === null) return null
          const label = field === 'rate_unit' ? rateUnitLabel(value as RateUnit, language)
            : typeof value === 'number' ? formatRate(value, null, language) : value
          return (
            <Button key={`${field}:${value}`} variant="secondary" block onClick={() => onEdit({ field, value } as FieldEdit)}>
              ✓ {fieldLabel(field, language)}: {label}
            </Button>
          )
        })
      })}

      {(needsSettlement || settlementLater || pending.includes('settlement_day')) && (
        <Button variant="secondary" block aria-pressed={settlementLater} onClick={() => onSettlementLater(!settlementLater)}>
          {settlementLater ? '✓ ' : ''}
          <Txt k="settlementLater" />
        </Button>
      )}

      {wageLooksHigh && (
        <p role="note" className="text-lg font-semibold">
          <Txt k="wageHigh" vars={{ amount: formatRate(draft.rate_amount, draft.rate_unit, language) ?? '' }} />
        </p>
      )}

      {advanceMentioned && (
        <p role="note" className="text-lg font-semibold">
          <Txt k="advanceMentioned" />
        </p>
      )}

      {source === 'demo' && namesMissing && (
        <p role="note" className="text-base">
          <Txt k="noNameWarning" />
        </p>
      )}

      <details>
        <summary className="min-h-12 cursor-pointer text-lg font-semibold">
          <Txt k="fullConversation" />
        </summary>
        <p className="mt-3 text-base leading-relaxed whitespace-pre-wrap">{draft.raw_transcript || '—'}</p>
        {audioUrl && (
          <audio controls src={audioUrl} className="mt-3 w-full">
            <track kind="captions" />
          </audio>
        )}
      </details>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-lg flex-col gap-2 border-t-2 border-slate-50 bg-slate-900 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {!ready && (
          <p id="why-locked" className="text-base font-semibold">
            <Txt k="whyLocked" vars={{ f: blockers.join(', ') }} />
          </p>
        )}
        <Button size="lg" block disabled={!ready} aria-describedby={ready ? undefined : 'why-locked'} onClick={onProceed}>
          <Txt k="allCorrect" />
        </Button>
        <Button variant="ghost" block onClick={() => setConfirmDiscard(true)}>
          <Txt k="discard" />
        </Button>
      </div>

      {confirmDiscard && (
        <ConfirmDialog
          title={t('discardTitle', language)}
          body={t('discardBody', language)}
          confirmLabel={t('discardYes', language)}
          cancelLabel={t('discardNo', language)}
          onConfirm={onDiscard}
          onCancel={() => setConfirmDiscard(false)}
        />
      )}
    </div>
  )
}
