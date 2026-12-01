import { CalendarClock, ChevronRight, MessageCircle, Mic, MicOff, Sparkles, Trash2, Wallet, Wrench } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '../components/Button'
import { usePrefs } from '../components/prefs'
import { TradeIcon } from '../components/TermIcon'
import { ScreenHeading, Txt } from '../components/ui'
import { useSunnuState } from '../mascot/sunnuStore'
import { formatRupees } from '../i18n/format'
import { useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import type { Dashboard, Hisaab } from '../services/ledger/derive'
import { balanceText, dateText, formatUnits, partyName, progressText, rowText } from '../services/ledger/words'
import type { PactMeta } from '../services/storage/local'
import type { SealedPact } from '../types/pact'

export interface ResumeSummary {
  label: string
}

interface HomeScreenProps {
  micBlocked: boolean
  speechSupported: boolean
  pacts: SealedPact[]
  meta: Record<string, PactMeta>
  dashboard: Dashboard
  deletedCount: number
  privacy: string
  resume: ResumeSummary | null
  hasSample: boolean
  onRecord: () => void
  onPractice: () => void
  onOpenHisaab: (pact: SealedPact) => void
  onAllAgreements: () => void
  onCheckReceipt: () => void
  onResume: () => void
  onDiscardResume: () => void
  onSample: () => void
  onRemoveSample: () => void
}

function Stat({ icon, label, value, sub, big = false }: { icon: ReactNode; label: string; value: string; sub?: string; big?: boolean }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 rounded-xl border-2 border-slate-50 bg-slate-950 p-3 ${big ? 'col-span-2 shadow-[0_4px_0_#1e1712]' : ''}`}>
      <span className="flex items-center gap-1.5 text-sm font-bold text-slate-400">
        {icon}
        {label}
      </span>
      <span className={`leading-tight text-slate-50 [overflow-wrap:anywhere] ${big ? 'figure text-[3.25rem] leading-none' : 'text-xl font-extrabold'}`}>{value}</span>
      {sub && <span className="text-sm [overflow-wrap:anywhere]">{sub}</span>}
    </div>
  )
}

function ActiveTile({ pact, hisaab, sample, onOpen }: { pact: SealedPact; hisaab: Hisaab; sample: boolean; onOpen: () => void }) {
  const language = useLanguage()
  const { hideAmounts } = usePrefs()
  const progress = progressText(hisaab, language)
  const share = hisaab.rateUnit === 'fixed_job' ? hisaab.units : hisaab.plannedUnits ? hisaab.units / hisaab.plannedUnits : null
  const tone = hisaab.status === 'owed' ? 'bg-amber-400 text-slate-900' : 'border-2 border-amber-400 text-amber-400'
  return (
    <button type="button" onClick={onOpen} className="flex w-full flex-col gap-3 rounded-xl border-2 border-slate-50 bg-slate-950 p-4 text-left shadow-[0_3px_0_#1e1712]">
      <span className="flex w-full items-start gap-3">
        <TradeIcon trade={pact.contract.trade} className="mt-0.5 size-9 shrink" />
        <span className="min-w-0 flex-1">
          <span className="block text-lg leading-tight font-bold [overflow-wrap:anywhere]">
            {partyName(pact, 'worker', language)} ↔ {partyName(pact, 'employer', language)}
          </span>
          <span className="block text-base">{pact.contract.trade}</span>
        </span>
        {sample && <span className="shrink-0 rounded-xl border-2 border-rose-400 px-1.5 text-xs font-black tracking-wider text-rose-400">{t('sampleTag', language)}</span>}
        <ChevronRight className="size-6 shrink" aria-hidden />
      </span>
      {share !== null && (
        <span className="block h-2.5 w-full overflow-hidden rounded-full border-2 border-slate-50 bg-slate-900" aria-hidden>
          <span className="block h-full bg-slate-50" style={{ width: `${Math.min(100, share * 100)}%` }} />
        </span>
      )}
      <span className="flex w-full flex-wrap items-center justify-between gap-2">
        <span className="text-base">{progress ?? (hisaab.units > 0 ? rowText({ kind: 'work', units: hisaab.units }, hisaab.rateUnit, language) : '')}</span>
        <span className={`rounded-full px-3 py-0.5 text-base font-black ${tone}`}>
          {hideAmounts && (hisaab.status === 'owed' || hisaab.status === 'ahead') ? t('amountHidden', language) : balanceText(hisaab, pact, language)}
        </span>
      </span>
    </button>
  )
}

/** Home: start a new agreement, and see where every running agreement stands. */
export function IdleScreen({
  micBlocked,
  speechSupported,
  pacts,
  meta,
  dashboard,
  deletedCount,
  privacy,
  resume,
  hasSample,
  onRecord,
  onPractice,
  onOpenHisaab,
  onAllAgreements,
  onCheckReceipt,
  onResume,
  onDiscardResume,
  onSample,
  onRemoveSample,
}: HomeScreenProps) {
  const language = useLanguage()
  const { hideAmounts } = usePrefs()
  const micDisabled = micBlocked || !speechSupported
  useSunnuState(micDisabled ? 'concern' : 'idle')
  const hasPacts = pacts.length > 0
  const money = (n: number) => (hideAmounts ? t('amountHidden', language) : formatRupees(n))
  const next = dashboard.nextPayment

  // How to bring it up: shown on both home layouts, closed by default so it costs nothing to people who know.
  const openerCard = (
    <details className="w-full rounded-xl border-2 border-slate-50 bg-slate-950 text-left">
      <summary className="flex min-h-12 cursor-pointer items-center gap-2 px-3 text-lg font-bold">
        <MessageCircle className="size-5 shrink-0" aria-hidden />
        <Txt k="openerTitle" />
      </summary>
      <div className="flex flex-col gap-3 px-3 pb-3 text-base">
        <p dir="auto">
          <Txt k="openerAfter" />
        </p>
        <p dir="auto" className="italic">
          <Txt k="openerWorker" />
        </p>
        <p dir="auto" className="italic">
          <Txt k="openerEmployer" />
        </p>
        <p dir="auto">
          <Txt k="openerPhone" />
        </p>
        <p dir="auto">
          <Txt k="openerBoth" />
        </p>
      </div>
    </details>
  )

  const micButton = (
    <button
      type="button"
      onClick={onRecord}
      disabled={!speechSupported}
      className={`relative grid shrink-0 place-items-center rounded-full border-2 border-slate-50 shadow-[0_5px_0_#1e1712] transition-transform active:translate-y-1 active:shadow-[0_1px_0_#1e1712] motion-reduce:active:translate-y-0 ${
        hasPacts ? 'size-20' : 'size-44'
      } ${micDisabled ? 'bg-slate-700 text-slate-400' : `bg-amber-400 text-slate-900 outline-[3px] outline-dashed outline-amber-500 ${hasPacts ? '-outline-offset-[8px]' : '-outline-offset-[13px]'}`}`}
      aria-label={micDisabled ? t('retryMic', language) : t('startTalking', language)}
    >
      {!micDisabled && <span aria-hidden className="pulse-ring absolute inset-0 rounded-full border-4 border-amber-500" />}
      {micDisabled ? <MicOff className={hasPacts ? 'size-9' : 'size-20'} strokeWidth={2.2} aria-hidden /> : <Mic className={hasPacts ? 'size-9' : 'size-20'} strokeWidth={2.2} aria-hidden />}
    </button>
  )

  return (
    <div className="flex flex-col gap-7">
      <ScreenHeading>{hasPacts ? <Txt k="hisaabTitle" /> : <Txt k="homeTitle" />}</ScreenHeading>

      {resume && (
        <section aria-labelledby="resume-heading" className="flex flex-col gap-3 rounded-xl border-2 border-dashed border-slate-50 p-4">
          <h2 id="resume-heading" className="text-lg font-bold">
            <Txt k="resumeTitle" />
          </h2>
          <p>{resume.label}</p>
          <div className="flex flex-col gap-2">
            <Button size="lg" block onClick={onResume}>
              <Txt k="resumeContinue" />
            </Button>
            <Button variant="ghost" block onClick={onDiscardResume}>
              <Txt k="discard" />
            </Button>
          </div>
        </section>
      )}

      {hasPacts ? (
        <>
          <section aria-label={t('hisaabTitle', language)} className="grid grid-cols-2 gap-3">
            <Stat
              big
              icon={<Wallet className="size-4" aria-hidden />}
              label={t('dashToPay', language)}
              value={money(dashboard.toPay)}
              sub={dashboard.ahead > 0 ? `${t('dashAhead', language)}: ${money(dashboard.ahead)}` : undefined}
            />
            <Stat icon={<Wrench className="size-4" aria-hidden />} label={t('dashDaysWeek', language)} value={t('dashDaysN', language, { n: formatUnits(dashboard.daysThisWeek) })} />
            <Stat
              icon={<CalendarClock className="size-4" aria-hidden />}
              label={t('dashNextPay', language)}
              value={next ? t('dashNextPayLine', language, { date: dateText(next.date, language), name: partyName(next.pact, 'worker', language) }) : t('dashNone', language)}
            />
          </section>

          <section className="flex items-center gap-4 rounded-xl border-2 border-slate-50 bg-amber-200 p-4" aria-describedby="home-hint">
            {micButton}
            <div className="min-w-0">
              <p className="display text-2xl text-amber-400">{micDisabled ? <Txt k="retryMic" /> : <Txt k="newAgreementShort" />}</p>
              <p id="home-hint" className="text-base" dir="auto">
                <Txt k="homeHint" />
              </p>
            </div>
          </section>
          {openerCard}

          {dashboard.active.length > 0 && (
            <section aria-labelledby="active-heading" className="flex flex-col gap-3">
              <h2 id="active-heading" className="text-lg font-bold">
                <Txt k="activeHeading" /> ({dashboard.active.length})
              </h2>
              <ul className="flex flex-col gap-3">
                {dashboard.active.slice(0, 6).map(({ pact, hisaab }) => (
                  <li key={pact.id}>
                    <ActiveTile pact={pact} hisaab={hisaab} sample={!!meta[pact.id]?.sample} onOpen={() => onOpenHisaab(pact)} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Button variant="secondary" block onClick={onAllAgreements}>
            <Txt k="allAgreements" vars={{ n: pacts.length }} />
          </Button>
        </>
      ) : (
        <section className="flex flex-col items-center gap-4 text-center" aria-describedby="home-hint">
          {micButton}
          <p aria-hidden className="display text-3xl text-amber-400">
            {micDisabled ? <Txt k="retryMic" block /> : <Txt k="startTalking" block />}
          </p>
          <p id="home-hint" dir="auto" className="max-w-sm text-lg">
            <Txt k="homeHint" />
          </p>
          {!speechSupported && (
            <p role="note" className="max-w-sm rounded-xl border-2 border-rose-400 bg-rose-950 p-3 text-base font-bold">
              <Txt k="micUnsupportedTitle" />. <Txt k="micUnsupportedBody" />
            </p>
          )}
          {openerCard}
        </section>
      )}

      {!hasPacts && (
        <section className="flex flex-col gap-2 rounded-xl border-2 border-dashed border-slate-50 p-4">
          <Button variant="secondary" block onClick={onSample} icon={<Sparkles className="size-5" aria-hidden />}>
            <Txt k="sampleTry" />
          </Button>
          <p className="text-base">
            <Txt k="sampleHint" />
          </p>
        </section>
      )}

      {!hasPacts && deletedCount > 0 && (
        <Button variant="ghost" block onClick={onAllAgreements}>
          <Txt k="deletedHeading" />
        </Button>
      )}

      <p className="text-base">{privacy}</p>

      <nav aria-label={t('home', language)} className="flex flex-col gap-2">
        <Button variant="ghost" block onClick={onPractice}>
          <Txt k="practice" />
        </Button>
        <Button variant="ghost" block onClick={onCheckReceipt}>
          <Txt k="checkReceipt" />
        </Button>
        {hasSample && (
          <Button variant="ghost" block onClick={onRemoveSample} icon={<Trash2 className="size-5" aria-hidden />}>
            <Txt k="sampleRemove" />
          </Button>
        )}
      </nav>
    </div>
  )
}
