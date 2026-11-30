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

/** Still emblem of the listening waveform: a resting shape, not a live meter, so it never moves. */
function Bloom({ muted }: { muted: boolean }) {
  const bars = 19
  const shades = muted ? ['#dfdbcf', '#d3cec0', '#b8b2a3'] : ['#d9d8ee', '#bdbce2', '#9a98cf']
  const layers: [number, number][] = [
    [1, 0],
    [0.62, 0.1],
    [0.3, 0.16],
  ]
  return (
    <svg viewBox="0 0 240 208" className="mx-auto h-52 w-60" aria-hidden>
      {layers.map(([scale, drop], layer) =>
        Array.from({ length: bars }, (_, i) => {
          const x = i / (bars - 1)
          const h = Math.max(6, (0.28 + 0.72 * Math.sin(Math.PI * x) ** 1.4) * 208 * 0.86 * scale)
          const pitch = 240 / bars
          return <rect key={`${layer}-${i}`} x={i * pitch + pitch * 0.25} y={(208 - h) / 2 + (x - 0.5) * 208 * drop} width={pitch * 0.5} height={h} rx={pitch * 0.25} fill={shades[layer]} />
        }),
      )}
    </svg>
  )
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
    <div className="flex flex-col gap-8 pt-2">
      <ScreenHeading>
        <Txt k="homeTitle" />
      </ScreenHeading>

      {resume && (
        <section aria-labelledby="resume-heading" className="flex flex-col gap-3">
          <h2 id="resume-heading" className="text-lg font-medium">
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

      <section className="flex flex-col gap-6" aria-describedby="home-hint">
        <Bloom muted={micDisabled} />
        <p id="home-hint" dir="auto" className="text-[1.35rem] leading-[1.45] tracking-tight">
          <Txt k="homeHint" />
        </p>
        <button
          type="button"
          onClick={onRecord}
          className={`flex min-h-16 w-full items-center justify-center gap-3 rounded-full border-[1.5px] px-7 font-mono text-base lowercase transition-transform active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-50 ${
            micDisabled ? 'border-slate-600 bg-slate-800 text-slate-300' : 'border-slate-50 bg-amber-400 text-slate-50'
          }`}
          aria-label={micDisabled ? t('retryMic', language) : t('startTalking', language)}
        >
          {micDisabled ? <MicOff className="size-5" strokeWidth={1.75} aria-hidden /> : <Mic className="size-5" strokeWidth={1.75} aria-hidden />}
          <span aria-hidden>{micDisabled ? <Txt k="retryMic" /> : <Txt k="startTalking" />}</span>
        </button>
        <p className="text-base leading-relaxed text-slate-400">{privacy}</p>
      </section>

      {pacts.length > 0 && (
        <section aria-labelledby="recent-heading" className="flex flex-col gap-3">
          <h2 id="recent-heading" className="text-lg font-medium">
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

      <nav aria-label={t('home', language)} className="flex flex-wrap gap-2">
        <Button variant="secondary" className="flex-1 whitespace-nowrap" onClick={onPractice}>
          <Txt k="practice" />
        </Button>
        <Button variant="secondary" className="flex-1 whitespace-nowrap" onClick={onCheckReceipt}>
          <Txt k="checkReceipt" />
        </Button>
      </nav>
    </div>
  )
}
