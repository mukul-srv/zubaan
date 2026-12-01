import { FileArchive, Printer } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '../components/Button'
import { Txt } from '../components/ui'
import { fieldLabel, formatRate, formatRupees, formatTimestamp } from '../i18n/format'
import { label } from '../i18n/labels'
import { useLanguage } from '../i18n/LanguageContext'
import { t, type UiKey } from '../i18n/ui'
import { chainHead, verifyChain, type ChainCheck } from '../services/ledger/chain'
import { computeHisaab } from '../services/ledger/derive'
import { balanceText, confirmationText, dateText, entryText, formatUnits, partyName, progressText } from '../services/ledger/words'

/** Papers carry real dates, never "today" / "yesterday". */
const onDay = (day: string, language: Language) => (day ? dateText(new Date(`${day}T12:00:00`), language) : '')
import { encodeReceipt, receiptQrDataUrl, shortCode } from '../services/receipt/code'
import type { ConsentRecord, Language, LedgerEntry, Party, SealedPact } from '../types/pact'
import { custodyOf, verifyCustody, type CustodyCheck, type CustodyEntry, type CustodyEvent } from '../services/custody/custody'
import type { EvidenceResult } from '../services/evidence/bundle'

const CUSTODY_LABEL: Record<CustodyEvent, UiKey> = {
  sealed: 'custodySealed',
  'copy-sent': 'custodyCopySent',
  'statement-sent': 'custodyStatementSent',
  paper: 'custodyPaper',
  'evidence-pack': 'custodyEvidence',
  backup: 'custodyBackup',
  restored: 'custodyRestored',
}

interface PaperScreenProps {
  pact: SealedPact
  chain: LedgerEntry[]
  custody: CustodyEntry[]
  sample: boolean
  /** Records the print in the custody trail. */
  onPrinted: () => Promise<unknown>
  /** Builds the evidence pack, hands it to the share sheet or downloads it, and records that in the trail. */
  onEvidence: () => Promise<EvidenceResult>
  onBack: () => void
}

/** Label in the reader's language with the English underneath, so one page serves both a worker and an officer. */
function Both({ k, vars }: { k: UiKey; vars?: Record<string, string | number> }) {
  const language = useLanguage()
  const primary = t(k, language, vars)
  const english = t(k, 'english', vars)
  return (
    <>
      {primary}
      {language !== 'english' && english !== primary && <span className="block text-[0.8em] font-normal opacity-80">{english}</span>}
    </>
  )
}

function consentHow(record: ConsentRecord, language: Language): string {
  const how = record.voice?.tapConfirmed ? 'byVoiceTapConfirmed' : record.voice?.match === 'match' ? 'byVoiceMatched' : record.method === 'voice' ? 'byVoiceUnchecked' : 'byTapOld'
  return t(how, language)
}

/**
 * The agreement and its account on one printable page (browser "Save as PDF"): terms, who agreed and how,
 * every hisaab row with who confirmed it, the dues line for a dispute, and the fingerprints and QR to check it.
 */
export function PaperScreen({ pact, chain, custody: initialCustody, sample, onPrinted, onEvidence, onBack }: PaperScreenProps) {
  const language = useLanguage()
  const [qr, setQr] = useState<string | null>(null)
  const [check, setCheck] = useState<ChainCheck | null>(null)
  const [custody, setCustody] = useState(initialCustody)
  const [custodyCheck, setCustodyCheck] = useState<CustodyCheck | null>(null)
  const [pack, setPack] = useState<{ state: 'idle' | 'busy' | 'failed' } | { state: 'done'; result: EvidenceResult }>({ state: 'idle' })
  useEffect(() => {
    let live = true
    void verifyCustody(pact.fingerprint, custody).then((c) => live && setCustodyCheck(c))
    return () => {
      live = false
    }
  }, [pact.fingerprint, custody])
  const makePack = async () => {
    setPack({ state: 'busy' })
    try {
      const result = await onEvidence()
      setPack({ state: 'done', result })
    } catch (error) {
      // Closing the share sheet is not a failure.
      setPack(error instanceof DOMException && error.name === 'AbortError' ? { state: 'idle' } : { state: 'failed' })
    }
    setCustody(custodyOf(pact.id))
  }
  const h = useMemo(() => computeHisaab(pact, chain), [pact, chain])
  const { contract } = pact
  const unit = contract.rate_unit
  const worker = partyName(pact, 'worker', language)
  const employer = partyName(pact, 'employer', language)
  const head = chainHead(pact.fingerprint, chain)

  useEffect(() => {
    let live = true
    void (async () => {
      const code = await encodeReceipt(pact)
      const url = await receiptQrDataUrl(code).catch(() => null)
      if (live) setQr(url)
      const c = await verifyChain(pact.fingerprint, chain)
      if (live) setCheck(c)
    })()
    return () => {
      live = false
    }
  }, [pact, chain])

  useEffect(() => {
    const previous = document.title
    document.title = `Zubaan-${pact.id}`
    return () => {
      document.title = previous
    }
  }, [pact.id])

  const terms: [Parameters<typeof fieldLabel>[0], string][] = [
    ['worker_name', worker],
    ['employer_name', employer],
    ['trade', contract.trade],
    ['rate_amount', formatRate(contract.rate_amount, unit, pact.language) ?? ''],
    ['duration', contract.duration],
    ['settlement_day', contract.settlement_day ?? t('settlementLaterValue', language)],
    ['perks', contract.perks.join(', ') || '—'],
  ]
  const parties: Party[] = ['worker', 'employer']

  return (
    <div className="flex flex-col gap-4">
      <div className="no-print flex flex-col gap-2">
        <Button
          size="lg"
          block
          onClick={async () => {
            await onPrinted()
            setCustody(custodyOf(pact.id))
            window.print()
          }}
          icon={<Printer className="size-6" aria-hidden />}
        >
          <Txt k="paperPrint" />
        </Button>
        <Button variant="secondary" block disabled={pack.state === 'busy'} onClick={() => void makePack()} icon={<FileArchive className="size-5" aria-hidden />}>
          <Txt k={pack.state === 'busy' ? 'evidenceBusy' : 'evidenceButton'} />
        </Button>
        <p className="text-base">
          <Txt k="evidenceWhy" />
        </p>
        <div role="status" aria-live="polite">
          {pack.state === 'done' && (
            <p className="text-base font-bold">
              {t('evidenceMade', language, { n: pack.result.files.length })}
              {pack.result.audio.some((a) => a.status === 'mismatch') && <span className="block text-rose-400">{t('evidenceAudioMismatch', language)}</span>}
            </p>
          )}
          {pack.state === 'failed' && (
            <p role="alert" className="text-base font-bold text-rose-400">
              <Txt k="evidenceFailed" />
            </p>
          )}
        </div>
        <Button variant="ghost" block onClick={onBack}>
          <Txt k="paperBack" />
        </Button>
      </div>

      <article className="paper-page flex flex-col gap-5 bg-white p-5 text-[15px] leading-snug text-[#1e1712] shadow-[0_0_0_2px_#d2c4a6]" aria-label={t('paperTitle', language)}>
        <header className="flex items-start justify-between gap-4 border-b-[3px] border-[#7a1f1a] pb-3">
          <div>
            <p className="text-sm font-black tracking-[0.2em] text-[#7a1f1a]">ZUBAAN · ज़ुबान</p>
            <h1 className="text-2xl font-black">
              <Both k="paperTitle" />
            </h1>
            <p className="mt-1 font-mono text-sm">
              #{pact.id} · {t('paperAgreedOn', language, { date: formatTimestamp(pact.createdAt, language) })}
            </p>
          </div>
          {qr && (
            <figure className="flex w-28 shrink-0 flex-col items-center gap-1 text-center text-[11px]">
              <img src={qr} alt="" className="size-28 [image-rendering:pixelated]" />
              <figcaption>{t('paperQr', language)}</figcaption>
            </figure>
          )}
        </header>

        {sample && <p className="border-2 border-[#b3261e] p-2 text-center font-black tracking-widest text-[#b3261e]">{t('sampleTag', language)}</p>}

        <section>
          <h2 className="mb-2 border-b border-[#b8a98a] text-lg font-black">
            <Both k="paperTerms" />
          </h2>
          <table className="w-full border-collapse">
            <tbody>
              {terms.map(([field, value]) => (
                <tr key={field} className="border-b border-dashed border-[#d2c4a6] align-top">
                  <th scope="row" className="w-2/5 py-1 pr-3 text-left font-bold">
                    {fieldLabel(field, language)}
                    {language !== 'english' && <span className="block text-[0.8em] font-normal opacity-80">{fieldLabel(field, 'english')}</span>}
                  </th>
                  <td className="py-1" dir="auto">
                    {value}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {pact.insights?.summary && (
            <p className="mt-2 italic" dir="auto">
              “{pact.insights.summary}”
            </p>
          )}
        </section>

        <section>
          <h2 className="mb-2 border-b border-[#b8a98a] text-lg font-black">
            <Both k="paperConsent" />
          </h2>
          <ul className="flex flex-col gap-1">
            {parties.map((p) => (
              <li key={p}>
                <span className="font-bold">
                  {label(p, language)} ({partyName(pact, p, language)}):
                </span>{' '}
                {consentHow(pact.consent[p], language)} · {formatTimestamp(pact.consent[p].at, language)}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="mb-2 border-b border-[#b8a98a] text-lg font-black">
            <Both k="paperAccount" />
          </h2>
          {chain.length === 0 ? (
            <p>{t('balanceNone', language)}</p>
          ) : (
            <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[14px]">
              <thead>
                <tr className="border-b-2 border-[#7a1f1a] text-left">
                  <th className="py-1 pr-2">#</th>
                  <th className="py-1 pr-2">{t('paperDate', language)}</th>
                  <th className="py-1 pr-2">{t('paperEntry', language)}</th>
                  <th className="py-1">{t('paperConfirmed', language)}</th>
                </tr>
              </thead>
              <tbody>
                {chain.map((row) => (
                  <tr key={row.id} className={`border-b border-dashed border-[#d2c4a6] align-top ${h.voided.has(row.id) ? 'line-through opacity-60' : ''}`}>
                    <td className="py-1 pr-2 font-mono">{row.seq}</td>
                    <td className="py-1 pr-2 whitespace-nowrap">{onDay(row.day, language)}</td>
                    <td className="py-1 pr-2" dir="auto">
                      {entryText(row, chain, unit, language)}
                    </td>
                    <td className="py-1">{confirmationText(row, pact, language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          )}
          <div className="mt-3 flex flex-col gap-0.5 border-t-2 border-[#7a1f1a] pt-2">
            <p>
              {unit === 'fixed_job'
                ? t('earnedJobLine', language, { share: progressText(h, language) ?? '', amount: formatRupees(h.earned) })
                : t('earnedLine', language, { units: formatUnits(h.units), rate: formatRupees(h.rate), amount: formatRupees(h.earned) })}
            </p>
            <p>
              {t('paidLine', language, { amount: formatRupees(h.paid) })}
              {h.advances > 0 && <> · {t('advanceNote', language, { amount: formatRupees(h.advances) })}</>}
            </p>
            <p className="text-xl font-black">{balanceText(h, pact, language)}</p>
          </div>
        </section>

        {h.balance > 0 && (
          <section className="border-[3px] border-[#7a1f1a] p-3">
            <h2 className="text-lg font-black">
              <Both k="paperDispute" />
            </h2>
            <p className="mt-1" dir="auto">
              {t('paperDisputeLine', language, { employer, worker, amount: formatRupees(h.balance), date: onDay(h.lastDay ?? '', language) })}
            </p>
            {language !== 'english' && (
              <p className="mt-1 text-[0.9em] opacity-80">
                {t('paperDisputeLine', 'english', {
                  employer: partyName(pact, 'employer', 'english'),
                  worker: partyName(pact, 'worker', 'english'),
                  amount: formatRupees(h.balance),
                  date: onDay(h.lastDay ?? '', 'english'),
                })}
              </p>
            )}
          </section>
        )}

        <section className="grid grid-cols-2 gap-6 pt-2" aria-label={t('paperSign', language)}>
          {(['worker', 'employer'] as const).map((p) => (
            <div key={p} className="flex flex-col gap-1">
              <div className="h-14 border-b-2 border-[#7a1f1a]" aria-hidden />
              <p className="text-[13px] font-bold">
                {label(p, language)}: {partyName(pact, p, language)}
              </p>
              <p className="text-[12px]">{t('paperSign', language)}</p>
            </div>
          ))}
        </section>

        <section className="text-[12px]">
          <h2 className="mb-1 border-b border-[#b8a98a] text-base font-black">
            <Both k="paperProof" />
          </h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="font-bold">{t('paperFingerprint', language)}</dt>
            <dd className="font-mono break-all">
              {pact.fingerprint} ({shortCode(pact.fingerprint)})
            </dd>
            <dt className="font-bold">{t('paperHead', language)}</dt>
            <dd className="font-mono break-all">{head}</dd>
            {pact.signature && (
              <>
                <dt className="font-bold">{t('paperSigner', language)}</dt>
                <dd className="font-mono">{pact.signature.keyId}</dd>
              </>
            )}
            {pact.audioDigest && (
              <>
                <dt className="font-bold">{t('paperRecording', language)}</dt>
                <dd className="font-mono break-all">{pact.audioDigest}</dd>
              </>
            )}
          </dl>
          {check && check.clockBack.length > 0 && <p className="mt-1 font-bold">{t('clockBackRows', language, { rows: check.clockBack.join(', ') })}</p>}
          {check && chain.length > 0 && (
            <p className="mt-2 font-bold">
              {check.ok
                ? check.signers.length
                  ? t('chainOk', language, { n: check.verified, key: check.signers.join(', ') })
                  : t('chainOkUnsigned', language, { n: check.verified })
                : t('chainBroken', language, { seq: check.problem?.seq ?? 0, n: check.verified })}
            </p>
          )}
        </section>

        <section className="text-[12px]">
          <h2 className="mb-1 border-b border-[#b8a98a] text-base font-black">
            <Both k="custodyTitle" />
          </h2>
          {custody.length === 0 ? (
            <p>{t('custodyNone', language)}</p>
          ) : (
            <ol className="flex flex-col gap-0.5">
              {custody.map((e) => (
                <li key={e.seq} className="grid grid-cols-[2rem_1fr] gap-x-2">
                  <span className="font-mono">{e.seq}</span>
                  <span>
                    {formatTimestamp(e.at, language)} · {t(CUSTODY_LABEL[e.event], language)}
                    {e.via ? ` (${e.via})` : ''}
                    {e.signature ? ` · ${e.signature.keyId}` : ''}
                    {e.digest ? <span className="block font-mono break-all opacity-80">SHA-256 {e.digest}</span> : null}
                  </span>
                </li>
              ))}
            </ol>
          )}
          {custodyCheck && custody.length > 0 && (
            <p className="mt-1 font-bold">
              {custodyCheck.ok ? t('custodyOk', language, { n: custodyCheck.verified }) : t('custodyBroken', language, { n: custodyCheck.brokenAt ?? 0 })}
              {custodyCheck.clockBack.length > 0 && <> · {t('clockBackRows', language, { rows: custodyCheck.clockBack.join(', ') })}</>}
            </p>
          )}
        </section>

        <footer className="border-t border-[#b8a98a] pt-2 text-[12px]">
          <p dir="auto">{t('paperDisclaimer', language)}</p>
          {language !== 'english' && <p className="mt-1 opacity-80">{t('paperDisclaimer', 'english')}</p>}
          <p className="mt-1">{t('paperPrinted', language, { date: formatTimestamp(new Date().toISOString(), language) })}</p>
        </footer>
      </article>
    </div>
  )
}
