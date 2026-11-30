import { Mic, MicOff } from 'lucide-react'
import { Button } from '../components/Button'
import { PactTile } from '../components/PactTile'
import { ScreenHeading, Txt } from '../components/ui'
import { useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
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
  deletedCount: number
  privacy: string
  resume: ResumeSummary | null
  onRecord: () => void
  onPractice: () => void
  onOpenPact: (pact: SealedPact) => void
  onAllAgreements: () => void
  onCheckReceipt: () => void
  onResume: () => void
  onDiscardResume: () => void
}

/** Home: one primary action (start talking), recent agreements, and secondary links. */
export function IdleScreen({
  micBlocked,
  speechSupported,
  pacts,
  meta,
  deletedCount,
  privacy,
  resume,
  onRecord,
  onPractice,
  onOpenPact,
  onAllAgreements,
  onCheckReceipt,
  onResume,
  onDiscardResume,
}: HomeScreenProps) {
  const language = useLanguage()
  const micDisabled = micBlocked || !speechSupported

  return (
    <div className="flex flex-col gap-8">
      <ScreenHeading>
        <Txt k="homeTitle" />
      </ScreenHeading>

      {resume && (
        <section aria-labelledby="resume-heading" className="flex flex-col gap-3">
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

      <section className="flex flex-col items-center gap-4 text-center" aria-describedby="home-hint">
        <button
          type="button"
          onClick={onRecord}
          className={`relative grid size-44 place-items-center rounded-full shadow-[6px_6px_0_#14163f] transition-transform active:translate-x-1 active:translate-y-1 active:shadow-[2px_2px_0_#14163f] focus-visible:ring-4 focus-visible:ring-slate-50 focus-visible:ring-offset-4 focus-visible:ring-offset-slate-900 ${
            micDisabled ? 'bg-slate-700 text-slate-300' : 'bg-amber-400 text-slate-900 outline-[3px] -outline-offset-[13px] outline-dashed outline-slate-900'
          }`}
          aria-label={micDisabled ? t('retryMic', language) : t('startTalking', language)}
        >
          {micDisabled ? <MicOff className="size-20" strokeWidth={2.2} aria-hidden /> : <Mic className="size-20" strokeWidth={2.2} aria-hidden />}
        </button>
        <p aria-hidden className="text-2xl font-extrabold text-amber-400">{micDisabled ? <Txt k="retryMic" block /> : <Txt k="startTalking" block />}</p>
        <p id="home-hint" dir="auto" className="max-w-sm text-lg">
          <Txt k="homeHint" />
        </p>
        <p className="max-w-sm text-base">{privacy}</p>
      </section>

      {pacts.length > 0 && (
        <section aria-labelledby="recent-heading" className="flex flex-col gap-3">
          <h2 id="recent-heading" className="text-lg font-bold">
            <Txt k="recent" />
          </h2>
          <ul className="flex flex-col gap-3">
            {pacts.slice(0, 3).map((pact) => (
              <li key={pact.id}>
                <PactTile pact={pact} meta={meta[pact.id]} onOpen={() => onOpenPact(pact)} />
              </li>
            ))}
          </ul>
          <Button variant="secondary" block onClick={onAllAgreements}>
            <Txt k="allAgreements" vars={{ n: pacts.length }} />
          </Button>
        </section>
      )}

      {pacts.length === 0 && deletedCount > 0 && (
        <Button variant="ghost" block onClick={onAllAgreements}>
          <Txt k="deletedHeading" />
        </Button>
      )}

      <nav aria-label={t('home', language)} className="flex flex-col gap-2">
        <Button variant={pacts.length === 0 ? 'secondary' : 'ghost'} block onClick={onPractice}>
          <Txt k="practice" />
        </Button>
        <Button variant="ghost" block onClick={onCheckReceipt}>
          <Txt k="checkReceipt" />
        </Button>
      </nav>
    </div>
  )
}
