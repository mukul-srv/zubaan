import { Pause, Play } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { TermIcon } from '../components/TermIcon'
import { HoldButton, ScreenHeading, SpeakButton, Steps, Txt } from '../components/ui'
import { usePrefs } from '../components/prefs'
import { buildReadback, fieldLabel, formatRate, formatTimestamp } from '../i18n/format'
import { label } from '../i18n/labels'
import { synthesisLang } from '../i18n/languages'
import { useLanguage } from '../i18n/LanguageContext'
import { loadLocale } from '../i18n/locales'
import { t, type UiKey } from '../i18n/ui'
import { SunnuLive } from '../mascot/Sunnu'
import { useSunnuState } from '../mascot/sunnuStore'
import { PENDING_TERM } from '../machine/pactMachine'
import { renderCertificate, type CertificateOptions } from '../services/certificate/render'
import { verifyPact, type VerifyResult } from '../services/certificate/seal'
import { shortCode } from '../services/receipt/code'
import { receiptExtras, saveReceiptImage, shareReceipt, type ShareVia } from '../services/share/platform'
import { normalisePhone } from '../services/share/whatsapp'
import { cancelSpeech, speak } from '../services/speech/synthesis'
import { getRecording } from '../services/storage/audioStore'
import type { PactMeta } from '../services/storage/local'
import type { ConsentRecord, DraftField, Party, SealedPact } from '../types/pact'

interface ConfirmedScreenProps {
  pact: SealedPact
  fresh: boolean
  practice: boolean
  meta?: PactMeta
  replacedBy?: string
  onCopySent: (via: ShareVia) => void
  onNext: () => void
  onHome: () => void
  onStartReal: () => void
  onRenew: () => void
  onDelete: () => void
  /** Opens this agreement's hisaab (absent for practice runs). */
  onHisaab?: () => void
}

const VIA_NAMES: Record<ShareVia, (language: Parameters<typeof t>[1]) => string> = {
  whatsapp: () => 'WhatsApp',
  telegram: () => 'Telegram',
  share: (language) => t('viaShare', language),
}

const VERIFY_KEYS: Record<VerifyResult, UiKey> = {
  valid: 'verifyOk',
  tampered: 'verifyTampered',
  'audio-missing': 'verifyAudioMissing',
  'audio-mismatch': 'verifyAudioMismatch',
}

/** After saving (fresh) the first job is getting a copy to the other party; reopened, it is the receipt itself. */
export function ConfirmedScreen({ pact, fresh, practice, meta, replacedBy, onCopySent, onNext, onHome, onStartReal, onRenew, onDelete, onHisaab }: ConfirmedScreenProps) {
  const language = useLanguage()
  const { speechRate, announce, hideAmounts } = usePrefs()
  const [verify, setVerify] = useState<VerifyResult | null>(null)
  const [recording, setRecording] = useState<Blob | null>(null)
  const [playing, setPlaying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [extras, setExtras] = useState<{ code: string; options: CertificateOptions } | null>(null)
  const [phone, setPhone] = useState('')
  const [phoneError, setPhoneError] = useState(false)
  const [copied, setCopied] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const options: CertificateOptions = useMemo(() => ({ ...(extras?.options ?? {}), practice }), [extras, practice])
  const certificateUrl = useMemo(() => renderCertificate(pact, options).toDataURL('image/png'), [pact, options])
  const audioUrl = useMemo(() => (recording ? URL.createObjectURL(recording) : null), [recording])
  const { contract } = pact

  // Sealed, once: Sunnu fills the top for a moment, then folds away and goes back to the bar.
  const [phase, setPhase] = useState<'show' | 'collapse' | 'gone'>(fresh ? 'show' : 'gone')
  useEffect(() => {
    if (phase === 'gone') return
    const timer = setTimeout(() => setPhase(phase === 'show' ? 'collapse' : 'gone'), phase === 'show' ? 2800 : 500)
    return () => clearTimeout(timer)
  }, [phase])
  useSunnuState(phase === 'gone' ? 'idle' : 'sealed', { hero: phase !== 'gone' })
  const celebration =
    phase !== 'gone' ? (
      <div aria-hidden className={`overflow-hidden transition-[max-height,opacity] duration-500 motion-reduce:transition-none ${phase === 'show' ? 'max-h-[40dvh]' : 'max-h-0 opacity-0'}`}>
        <SunnuLive slot="hero" />
      </div>
    ) : null

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const blob = pact.recordingId ? await getRecording(pact.recordingId) : null
      if (cancelled) return
      setRecording(blob)
      setVerify(await verifyPact(pact, blob))
      if (!practice) {
        const next = await receiptExtras(pact)
        if (!cancelled) setExtras(next)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [pact, practice])

  useEffect(() => {
    if (fresh && !practice) announce(t('doneSpoken', language), { speak: true })
  }, [fresh, practice, announce, language])

  useEffect(() => () => void (audioUrl && URL.revokeObjectURL(audioUrl)), [audioUrl])
  useEffect(() => () => cancelSpeech(), [])

  const togglePlayback = async () => {
    if (playing) {
      audioRef.current?.pause()
      cancelSpeech()
      setPlaying(false)
      return
    }
    setPlaying(true)
    cancelSpeech()
    if (audioUrl && audioRef.current) {
      audioRef.current.currentTime = 0
      await audioRef.current.play().catch(() => setPlaying(false))
      return
    }
    await speak(contract.raw_transcript, { lang: synthesisLang(pact.language), rate: speechRate })
    setPlaying(false)
  }

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setActionError(null)
    try {
      await action()
    } catch (error) {
      // Closing the share sheet is not a failure; anything else gets a plain "try again" in the app language.
      if (!(error instanceof Error && error.name === 'AbortError')) setActionError(t('micErrorBody', language))
    } finally {
      setBusy(false)
    }
  }

  const send = (via: ShareVia) => {
    let normalised: string | null = null
    if (via === 'whatsapp' && phone.trim()) {
      normalised = normalisePhone(phone)
      setPhoneError(!normalised)
      if (!normalised) return
    }
    if (!extras) return
    void run(async () => {
      // The copy goes to the worker, so it is written in the worker's language.
      const workerLanguage = pact.recordingConsent?.languages?.worker ?? pact.language
      await loadLocale(workerLanguage)
      await shareReceipt(pact, via, { ...extras, phone: normalised, language: workerLanguage })
      onCopySent(via)
    })
  }

  const consentText = (party: Party, record: ConsentRecord) => {
    const how = record.voice?.tapConfirmed
      ? 'byVoiceTapConfirmed'
      : record.voice?.match === 'match'
        ? 'byVoiceMatched'
        : record.method === 'voice'
          ? 'byVoiceUnchecked'
          : 'byTapOld'
    return t('consentLine', language, { party: label(party, language), how: t(how, language), when: formatTimestamp(record.at, language) })
  }

  const settlement = contract.settlement_day === null ? t('settlementLaterValue', language) : contract.settlement_day === PENDING_TERM ? PENDING_TERM : contract.settlement_day
  const terms: [DraftField, string][] = [
    ['worker_name', contract.worker_name ?? '—'],
    ['employer_name', contract.employer_name ?? '—'],
    ['trade', contract.trade],
    ['rate_amount', hideAmounts ? t('amountHidden', language) : (formatRate(contract.rate_amount, contract.rate_unit, pact.language) ?? '—')],
    ['duration', contract.duration],
    ['settlement_day', settlement],
    ['perks', contract.perks.join(', ') || '—'],
  ]

  if (practice) {
    return (
      <div className="flex flex-col gap-5">
        <Steps current={3} />
        {celebration}
        <ScreenHeading>
          <Txt k="practiceDoneTitle" />
        </ScreenHeading>
        <p className="text-lg">
          <Txt k="practiceDoneBody" />
        </p>
        <img src={certificateUrl} alt="" className="w-full rounded-xl border-2 border-slate-50" />
        <Button size="lg" block onClick={onStartReal}>
          <Txt k="startReal" />
        </Button>
        <Button variant="ghost" block onClick={onHome}>
          <Txt k="home" />
        </Button>
      </div>
    )
  }

  const termsSection = (
      <section aria-labelledby="terms-heading" className="flex flex-col gap-2">
        <h2 id="terms-heading" className="text-xl font-bold">
          <Txt k="termsHeading" />
        </h2>
        <dl className="flex flex-col gap-1 text-lg">
          {terms.map(([field, value]) => (
            <div key={field} className="flex flex-wrap items-center gap-2">
              <TermIcon field={field} trade={contract.trade} />
              <dt className="inline font-semibold text-slate-400">{fieldLabel(field, language)}: </dt>
              <dd className="inline font-extrabold">{value}</dd>
            </div>
          ))}
        </dl>
        <SpeakButton text={buildReadback(contract, language, { names: true, question: false })} label="hearAgreement" />
      </section>
  )

  const copyLine = meta?.copySentAt
    ? t('copySent', language, { via: VIA_NAMES[meta.copySentVia ?? 'share'](language), when: formatTimestamp(meta.copySentAt, language) })
    : t('copyNotSent', language)

  return (
    <div className="flex flex-col gap-6">
      {fresh && <Steps current={3} />}
      {celebration}
      <ScreenHeading>
        {fresh ? <Txt k="doneTitle" /> : <Txt k="receiptTitle" vars={{ id: pact.id }} />}
        {fresh && <span className="block font-mono font-medium tracking-wide">#{pact.id}</span>}
      </ScreenHeading>

      {replacedBy && (
        <p role="note" className="text-lg font-bold">
          ⚠ <Txt k="replacedBy" vars={{ id: replacedBy }} />
        </p>
      )}

      {(pact.consent.worker.voice?.match === 'unavailable' || pact.consent.employer.voice?.match === 'unavailable') && (
        <p role="note" className="text-lg font-bold">
          ⚠ <Txt k="voiceNotCheckedBanner" />
        </p>
      )}

      {verify && (
        <p role="status" className={`text-lg font-extrabold ${verify === 'valid' ? 'text-emerald-700' : ''}`}>
          {verify === 'valid' ? '✓ ' : '⚠ '}
          <Txt k={VERIFY_KEYS[verify]} />
        </p>
      )}

      {/* The ticket: the signed receipt, slid out of Sunnu. */}
      {fresh && <img src={certificateUrl} alt="" className="ticket-out w-full rounded-xl border-2 border-slate-50 shadow-[0_4px_0_#1e1712]" />}

      {!fresh && termsSection}

      <section aria-labelledby="send-heading" className="flex flex-col gap-3">
        <h2 id="send-heading" className="text-xl font-bold">
          <Txt k={fresh ? 'sendCopyTo' : 'sendCopy'} />
        </h2>
        <p role="status" className="text-base">
          {copyLine}
        </p>
        <div className="flex flex-col gap-1">
          <label htmlFor="copy-phone" className="text-base font-semibold">
            <Txt k="phoneNumber" />
          </label>
          <input
            id="copy-phone"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value)
              setPhoneError(false)
            }}
            aria-describedby="copy-phone-help"
            aria-invalid={phoneError}
            className="min-h-14 rounded-xl border-2 border-slate-50 bg-slate-950 px-4 text-lg"
          />
          <p id="copy-phone-help" className="text-base">
            {phoneError ? <Txt k="phoneInvalid" /> : <Txt k="phoneHelp" />}
          </p>
        </div>
        <Button size="lg" block variant="success" disabled={busy || !extras} onClick={() => send('whatsapp')}>
          <Txt k="viaWhatsapp" />
        </Button>
        <Button size="lg" block variant="secondary" disabled={busy || !extras} onClick={() => send('telegram')}>
          <Txt k="viaTelegram" />
        </Button>
        <Button block variant="secondary" disabled={busy || !extras} onClick={() => send('share')}>
          <Txt k="viaShare" />
        </Button>
        {actionError && (
          <p role="alert" className="text-base">
            {actionError}
          </p>
        )}
      </section>

      {fresh && (
        <Button size="lg" block variant="secondary" onClick={onNext}>
          <Txt k="nextAgreement" />
        </Button>
      )}

      {fresh && termsSection}

      <section aria-labelledby="consent-heading" className="flex flex-col gap-1 text-lg">
        <h2 id="consent-heading" className="text-xl font-bold">
          <Txt k="consentHeading" />
        </h2>
        <p>{consentText('worker', pact.consent.worker)}</p>
        <p>{consentText('employer', pact.consent.employer)}</p>
        {pact.recordingConsent && (
          <>
            <p>
              <Txt k="recordingAgreed" />
            </p>
            {pact.recordingConsent.voicesDistinct === false && (
              <p>
                <Txt k="sameVoice" />
              </p>
            )}
          </>
        )}
        <p>{pact.audioDigest ? <Txt k={verify === 'audio-missing' ? 'audioLost' : 'audioKept'} /> : <Txt k="audioNotKept" />}</p>
        {pact.replaces && (
          <p>
            <Txt k="replaces" vars={{ id: pact.replaces }} />
          </p>
        )}
        {replacedBy && (
          <p>
            <Txt k="replacedBy" vars={{ id: replacedBy }} />
          </p>
        )}
        <p className="font-semibold">
          <Txt k="legalLine" />
        </p>
      </section>

      <div className="flex flex-col gap-3">
        {onHisaab && (
          <Button block size="lg" onClick={onHisaab}>
            <Txt k="hisaabOpen" />
          </Button>
        )}
        <Button block variant="secondary" onClick={() => void togglePlayback()} icon={playing ? <Pause className="size-5" aria-hidden /> : <Play className="size-5" aria-hidden />}>
          {playing ? <Txt k="stop" /> : <Txt k={audioUrl ? 'playRecording' : 'hearTranscript'} />}
        </Button>
        {audioUrl && <audio ref={audioRef} src={audioUrl} onEnded={() => setPlaying(false)} className="hidden" />}
        <Button block variant="secondary" disabled={busy || !extras} onClick={() => extras && void run(() => saveReceiptImage(pact, options))}>
          <Txt k="saveImage" />
        </Button>
        <Button block variant="secondary" onClick={onRenew}>
          <Txt k="renew" />
        </Button>
      </div>

      {!fresh && <img src={certificateUrl} alt="" className="w-full rounded-xl border-2 border-slate-50" />}

      {!!pact.history?.length && (
        <details>
          <summary className="min-h-12 cursor-pointer text-lg font-semibold">
            <Txt k="historyHeading" /> ({pact.history.length})
          </summary>
          <ol className="mt-2 flex list-decimal flex-col gap-1 pl-6 text-base">
            {pact.history.map((h, i) => (
              <li key={i}>
                {formatTimestamp(h.at, language).split(', ').pop()} —{' '}
                {h.kind === 'edit' && t('historyEdit', language, { f: h.field ? fieldLabel(h.field, language) : '', from: h.from ?? '—', to: h.to ?? '—' })}
                {h.kind === 'refused' && t('historyRefused', language, { party: h.party ? label(h.party, language) : '' })}
                {h.kind === 'mismatch' && t('historyMismatch', language, { party: h.party ? label(h.party, language) : '' })}
                {h.kind === 'undo' && t('historyUndo', language)}
                {h.kind === 'chosen' && t('historyChosenAmount', language, { amount: `₹${Number(h.to).toLocaleString('en-IN')}` })}
              </li>
            ))}
          </ol>
        </details>
      )}

      <details>
        <summary className="min-h-12 cursor-pointer text-lg font-semibold">
          <Txt k="technical" />
        </summary>
        <p className="mt-2 text-base">
          <Txt k="shortCodeLabel" />: <span className="font-mono font-medium tracking-wide">{shortCode(pact.fingerprint)}</span>
        </p>
        <p className="mt-2 text-base">
          <Txt k="phoneSign" />: <span className="font-mono font-medium tracking-wide">{pact.signature?.keyId ?? '—'}</span>
        </p>
        {extras && (
          <Button
            variant="secondary"
            className="mt-2"
            onClick={async () => {
              await navigator.clipboard?.writeText(extras.code)
              setCopied(true)
            }}
          >
            <Txt k={copied ? 'copied' : 'copyCode'} />
          </Button>
        )}
        <p className="mt-2 font-mono font-medium tracking-wide text-sm break-all">SHA-256: {pact.fingerprint}</p>
        <pre className="mt-2 overflow-x-auto text-sm">{JSON.stringify(contract, null, 2)}</pre>
        {extras && <p className="mt-2 font-mono font-medium tracking-wide text-sm break-all">{extras.code}</p>}
      </details>

      <details>
        <summary className="min-h-12 cursor-pointer text-lg font-semibold">
          <Txt k="deleteAgreement" />
        </summary>
        <p className="my-2 text-base">
          <Txt k="deleteWarn" />
        </p>
        {!practice && !meta?.copySentAt && (
          <p role="note" className="my-2 text-base font-bold text-rose-400">
            <Txt k="deleteNoCopy" />
          </p>
        )}
        <HoldButton
          label={t('holdToDelete', language)}
          onHold={onDelete}
          confirmTitle={t('deleteAgreement', language)}
          confirmBody={!practice && !meta?.copySentAt ? `${t('deleteWarn', language)} ${t('deleteNoCopy', language)}` : t('deleteWarn', language)}
          confirmLabel={t('deleteConfirm', language)}
          cancelLabel={t('discardNo', language)}
        />
      </details>

      <Button variant="ghost" block onClick={onHome}>
        <Txt k="home" />
      </Button>
    </div>
  )
}
