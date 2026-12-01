import { CalendarCheck, FileText, IndianRupee, Mic, Receipt, Send, ShieldAlert, ShieldCheck, Undo2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { usePrefs } from '../components/prefs'
import { TradeIcon } from '../components/TermIcon'
import { ConfirmDialog, ScreenHeading, Txt } from '../components/ui'
import { useSentence } from '../hooks/useSentence'
import { useVoiceTurn } from '../hooks/useVoiceTurn'
import { formatRate, formatRupees } from '../i18n/format'
import { label } from '../i18n/labels'
import { synthesisLang } from '../i18n/languages'
import { useLanguage } from '../i18n/LanguageContext'
import { useSunnuState } from '../mascot/sunnuStore'
import { t } from '../i18n/ui'
import { buildEntry, verifyChain, type ChainCheck, type NewEntry } from '../services/ledger/chain'
import { addDays, computeHisaab, dayKey, nextPaymentDate } from '../services/ledger/derive'
import { parseSpokenEntry, type SpokenEntry } from '../services/ledger/spoken'
import { pactVoices } from '../services/ledger/voices'
import {
  balanceText,
  confirmationText,
  confirmer,
  dateText,
  dayText,
  entryText,
  formatUnits,
  partyName,
  progressText,
  rowText,
} from '../services/ledger/words'
import { deviceKeys } from '../services/receipt/signing'
import { cancelSpeech, speak } from '../services/speech/synthesis'
import { deleteRecording } from '../services/storage/audioStore'
import { decideTurn } from '../services/voice/signature'
import type { Language, LedgerConfirmation, LedgerEntry, Party, SealedPact } from '../types/pact'

interface HisaabScreenProps {
  pact: SealedPact
  chain: LedgerEntry[]
  sample: boolean
  onAppend: (rows: LedgerEntry[]) => void
  onOpenReceipt: () => void
  onPaper: () => void
  onShare: (h: ReturnType<typeof computeHisaab>, via: 'whatsapp' | 'telegram' | 'share' | 'copy') => Promise<void>
  onBack: () => void
}

/** A row waiting for the party it counts against to say yes. */
interface Pending {
  row: NewEntry
  party: Party
  /** In the confirming party's language (spoken to them). */
  text: string
  /** In the app's language (what the screen says once it is written). */
  saved: string
  /** A work day already written for this day. */
  duplicate: boolean
}

type Problem = { key: 'confirmSaidNo' | 'confirmWrongVoice' | 'confirmNoReply'; party: Party } | null

/**
 * One agreement's hisaab: what has been worked, what has been paid and what is still due — every number
 * computed from append-only, hash-chained rows, each confirmed in the voice of the party it counts against.
 */
export function HisaabScreen({ pact, chain, sample, onAppend, onOpenReceipt, onPaper, onShare, onBack }: HisaabScreenProps) {
  const language = useLanguage()
  const { speechRate, voicePrompts, announce, hideAmounts } = usePrefs()
  const sentence = useSentence(language)
  const turn = useVoiceTurn(language)
  const [pending, setPending] = useState<Pending[]>([])
  const [problem, setProblem] = useState<Problem>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [payForm, setPayForm] = useState(false)
  const [voidTarget, setVoidTarget] = useState<LedgerEntry | null>(null)
  const [check, setCheck] = useState<ChainCheck | null>(null)
  const [voicesKnown, setVoicesKnown] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)
  const [sharing, setSharing] = useState(false)
  const chainRef = useRef(chain)
  useEffect(() => {
    chainRef.current = chain
  }, [chain])

  const unit = pact.contract.rate_unit
  const h = useMemo(() => computeHisaab(pact, chain), [pact, chain])
  const langOf = (p: Party): Language => pact.recordingConsent?.languages?.[p] ?? language
  const worker = partyName(pact, 'worker', language)
  const employer = partyName(pact, 'employer', language)
  const money = (n: number) => (hideAmounts ? t('amountHidden', language) : formatRupees(n))
  const nextPay = nextPaymentDate(pact.contract.settlement_day, new Date())

  useEffect(() => {
    let live = true
    void verifyChain(pact.fingerprint, chain).then((c) => live && setCheck(c))
    return () => {
      live = false
    }
  }, [pact.fingerprint, chain])

  useEffect(() => {
    let live = true
    void pactVoices(pact).then((v) => live && setVoicesKnown(!!v.worker && !!v.employer))
    return () => {
      live = false
    }
  }, [pact])

  useEffect(() => () => cancelSpeech(), [])

  const queue = (rows: SpokenEntry[]) => {
    setProblem(null)
    setNotice(null)
    setPending(
      rows.map((r) => {
        const party = confirmer(r)
        const duplicate = r.kind === 'work' && unit === 'per_day' && h.live.some((x) => x.kind === 'work' && x.day === r.day)
        return {
          row: { ...r, source: 'voice', confirmedBy: null },
          party,
          text: rowText(r, unit, langOf(party)),
          saved: t('confirmSaved', language, { row: rowText(r, unit, language) }),
          duplicate,
        }
      }),
    )
  }

  const current = pending[0] ?? null

  // Ask the right party, in their language, then listen for their yes.
  const ask = async (p: Pending) => {
    setProblem(null)
    const lang = langOf(p.party)
    const question = t('confirmRowAsk', lang, { name: partyName(pact, p.party, lang), row: p.text, day: dayText(p.row.day, lang) })
    const prompt = p.duplicate ? `${t('dupDay', lang, { day: dayText(p.row.day, lang) })} ${question}` : question
    if (voicePrompts) await speak(prompt, { lang: synthesisLang(lang), rate: speechRate })
    const result = await turn.listen('consent', p.party, lang)
    if (result.micError) {
      setProblem({ key: 'confirmNoReply', party: p.party })
      return
    }
    if (result.reply === 'no') {
      if (result.clipId) void deleteRecording(result.clipId)
      setProblem({ key: 'confirmSaidNo', party: p.party })
      setPending([])
      announce(t('confirmSaidNo', language, { party: partyName(pact, p.party, language) }), { speak: true })
      return
    }
    if (result.reply !== 'yes') {
      if (result.clipId) void deleteRecording(result.clipId)
      setProblem({ key: 'confirmNoReply', party: p.party })
      return
    }
    const voices = await pactVoices(pact)
    const own = voices[p.party]
    const theirs = voices[p.party === 'worker' ? 'employer' : 'worker']
    const decision = own && theirs ? decideTurn(result.signature, own, theirs) : null
    if (decision && decision.status !== 'match') {
      if (result.clipId) void deleteRecording(result.clipId)
      setProblem({ key: decision.status === 'mismatch' ? 'confirmWrongVoice' : 'confirmNoReply', party: p.party })
      if (decision.status === 'mismatch') announce(t('confirmWrongVoice', language, { party: partyName(pact, p.party, language) }), { speak: true })
      return
    }
    await commit(p, {
      party: p.party,
      method: 'voice',
      match: decision ? 'match' : 'unavailable',
      score: decision?.own ?? null,
      heard: result.heard,
      clipId: result.clipId,
      clipDigest: result.clipDigest,
    })
  }

  const commit = async (p: Pending, confirmedBy: LedgerConfirmation) => {
    setSaving(true)
    try {
      const keys = await deviceKeys()
      const row = await buildEntry(pact, chainRef.current, { ...p.row, confirmedBy }, keys)
      chainRef.current = [...chainRef.current, row]
      onAppend([row])
      setNotice(p.saved)
      announce(p.saved, { speak: true })
      setPending((rest) => rest.slice(1))
    } catch (error) {
      setNotice(error instanceof Error && error.message === 'storageFull' ? t('storageFull', language) : t('saveRetry', language))
    } finally {
      setSaving(false)
    }
  }

  const tapConfirm = (p: Pending) =>
    void commit(p, { party: p.party, method: 'tap', match: 'unavailable', score: null, heard: '', clipId: null, clipDigest: null })

  const sayIt = async () => {
    setNotice(null)
    setProblem(null)
    const result = await sentence.listen()
    if (result.error) {
      setNotice(t('voiceUnavailable', language))
      return
    }
    if (!result.text) {
      setNotice(t('logNothingHeard', language))
      return
    }
    const rows = parseSpokenEntry(result.text, unit, new Date())
    if (!rows.length) {
      setNotice(t('logNotUnderstood', language, { heard: result.text }))
      return
    }
    queue(rows)
  }

  const today = dayKey(new Date())
  const quickWork = () => queue([{ kind: 'work', day: today, units: 1 }])
  const workLabel = unit === 'per_month' ? 'addWorkMonth' : unit === 'fixed_job' ? 'addJobDone' : 'addWorkDay'
  const jobDone = unit === 'fixed_job' && h.units >= 1

  const startVoid = (target: LedgerEntry) => {
    setVoidTarget(null)
    const party = confirmer({ kind: 'void', voidsRow: target })
    setPending([
      {
        row: { kind: 'void', day: today, voids: target.id, source: 'voice', confirmedBy: null },
        party,
        text: t('rowVoid', langOf(party), { what: entryText(target, chain, unit, langOf(party)) }),
        saved: t('voidSaved', language, { what: entryText(target, chain, unit, language) }),
        duplicate: false,
      },
    ])
  }

  // Money due: Sunnu keeps an anxious eye on the account from the bar.
  useSunnuState(h.status === 'owed' ? 'concern' : 'idle')

  const rows = [...chain].reverse()

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-3">
        <TradeIcon trade={pact.contract.trade} className="mt-1 size-10 shrink-0" />
        <div className="min-w-0 flex-1">
          <ScreenHeading>
            <Txt k="hisaabTitle" />
          </ScreenHeading>
          <p className="text-lg font-bold [overflow-wrap:anywhere]">{t('hisaabWith', language, { worker, employer })}</p>
          <p className="text-base">
            {pact.contract.trade} · {hideAmounts ? t('amountHidden', language) : formatRate(pact.contract.rate_amount, unit, pact.language)} · #{pact.id}
          </p>
          {sample && <span className="mt-1 inline-block rounded-md border-2 border-rose-400 px-2 text-sm font-black tracking-wider text-rose-400">{t('sampleTag', language)}</span>}
        </div>
      </div>

      {/* Where the account stands */}
      <section aria-labelledby="balance-heading" className="raised rounded-xl border-2 border-slate-50 bg-slate-900 p-5">
        <h2 id="balance-heading" className="display text-[2.25rem] leading-[1.05] text-slate-50">
          {hideAmounts && h.status !== 'not-started' && h.status !== 'settled' ? t('amountHidden', language) : balanceText(h, pact, language)}
        </h2>
        <p className="mt-1 text-base">
          {h.status === 'owed'
            ? t('balanceOwedSub', language, { worker })
            : h.status === 'ahead'
              ? t('balanceAheadSub', language, { worker })
              : h.status === 'settled'
                ? t('balanceSettledSub', language)
                : t('balanceNoneSub', language)}
        </p>
        {h.status !== 'not-started' && (
          <dl className="mt-4 flex flex-col gap-1 border-t-2 border-dashed border-slate-600 pt-3 text-base">
            <div>
              <dt className="sr-only">{label('trade', language)}</dt>
              <dd>
                {unit === 'fixed_job'
                  ? t('earnedJobLine', language, { share: progressText(h, language) ?? '', amount: money(h.earned) })
                  : t('earnedLine', language, { units: formatUnits(h.units), rate: money(h.rate), amount: money(h.earned) })}
              </dd>
            </div>
            <div>
              <dt className="sr-only">{t('addPayment', language)}</dt>
              <dd>
                {t('paidLine', language, { amount: money(h.paid) })}
                {h.advances > 0 && <> · {t('advanceNote', language, { amount: money(h.advances) })}</>}
              </dd>
            </div>
          </dl>
        )}
        {h.plannedUnits !== null && unit !== 'fixed_job' && (
          <div className="mt-4">
            <div className="h-3 overflow-hidden rounded-full border-2 border-slate-50 bg-slate-950" aria-hidden>
              <div className="h-full bg-slate-50 transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.min(100, (h.units / h.plannedUnits) * 100)}%` }} />
            </div>
            <p className="mt-1 text-base font-bold">{progressText(h, language)}</p>
          </div>
        )}
        <p className="mt-3 text-base">
          {nextPay ? t('nextPayDay', language, { date: dateText(nextPay, language) }) : pact.contract.settlement_day ? t('payDayRule', language, { rule: pact.contract.settlement_day }) : null}
        </p>
      </section>

      {/* Add an entry */}
      {!current && (
        <section aria-label={t('logByVoice', language)} className="flex flex-col gap-3">
          <Button size="lg" block onClick={() => void sayIt()} disabled={sentence.listening || saving} icon={<Mic className="size-6" aria-hidden />}>
            {sentence.listening ? <Txt k="logListening" /> : <Txt k="logByVoice" />}
          </Button>
          {sentence.listening ? (
            <div className="flex flex-col gap-2">
              <p dir="auto" className="min-h-7 text-lg italic" aria-live="polite">
                {sentence.heard || '…'}
              </p>
              <Button variant="secondary" block onClick={sentence.stop}>
                <Txt k="logDoneSpeaking" />
              </Button>
            </div>
          ) : (
            <p className="text-base">
              <Txt k="logByVoiceHint" />
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={quickWork} disabled={jobDone || saving} icon={<CalendarCheck className="size-5" aria-hidden />}>
              <Txt k={workLabel} />
            </Button>
            <Button variant="secondary" onClick={() => setPayForm(true)} disabled={saving} icon={<IndianRupee className="size-5" aria-hidden />}>
              <Txt k="addPayment" />
            </Button>
          </div>
        </section>
      )}

      {notice && (
        <p role="status" className="rounded-xl border-2 border-amber-400 bg-amber-200 p-3 text-base font-bold" dir="auto">
          {notice}
        </p>
      )}

      {/* The party it counts against confirms */}
      {current && (
        <section aria-labelledby="confirm-heading" className="raised flex flex-col gap-3 rounded-xl border-2 border-slate-50 bg-amber-200 p-5">
          <h2 id="confirm-heading" className="text-xl font-black">
            {t('confirmRowTitle', language, { party: partyName(pact, current.party, language) })}
          </h2>
          <p className="text-2xl font-black text-amber-400" dir="auto">
            {current.text}
          </p>
          <p className="text-base">{dayText(current.row.day, language)}</p>
          {current.duplicate && (
            <p role="alert" className="rounded-xl border-2 border-rose-400 bg-rose-950 p-3 text-base font-bold">
              {t('dupDay', language, { day: dayText(current.row.day, language) })}
            </p>
          )}
          <p className="text-base">
            <Txt k="confirmWhy" />
          </p>
          {turn.listening ? (
            <p className="text-lg font-bold" aria-live="polite">
              {t('confirmListen', language, { party: partyName(pact, current.party, language) })}… <span dir="auto" className="font-normal italic">{turn.heard}</span>
            </p>
          ) : (
            <Button size="lg" block onClick={() => void ask(current)} disabled={saving} icon={<Mic className="size-6" aria-hidden />}>
              {t('confirmListen', language, { party: partyName(pact, current.party, language) })}
            </Button>
          )}
          {problem && (
            <p role="alert" className="font-bold text-rose-400">
              {t(problem.key, language, { party: partyName(pact, problem.party, language) })}
            </p>
          )}
          {voicesKnown === false && !turn.listening && (
            <>
              <Button variant="secondary" block onClick={() => tapConfirm(current)} disabled={saving}>
                <Txt k="confirmTap" />
              </Button>
              <p className="text-sm">
                <Txt k="confirmTapNote" />
              </p>
            </>
          )}
          <Button
            variant="ghost"
            block
            onClick={() => {
              turn.cancel()
              setPending([])
              setProblem(null)
            }}
          >
            <Txt k="cancel" />
          </Button>
        </section>
      )}

      {/* Chain check */}
      {check && chain.length > 0 && (
        <p className={`flex items-start gap-2 text-base ${check.ok ? '' : 'font-bold text-rose-400'}`} role={check.ok ? undefined : 'alert'}>
          {check.ok ? <ShieldCheck className="mt-0.5 size-5 shrink-0" aria-hidden /> : <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden />}
          <span>
            {check.ok
              ? check.signers.length
                ? t('chainOk', language, { n: check.verified, key: check.signers.join(', ') })
                : t('chainOkUnsigned', language, { n: check.verified })
              : t('chainBroken', language, { seq: check.problem?.seq ?? 0, n: check.verified })}
          </span>
        </p>
      )}

      {/* Entries */}
      <section aria-labelledby="entries-heading" className="flex flex-col gap-3">
        <h2 id="entries-heading" className="text-lg font-bold">
          <Txt k="entriesHeading" /> ({chain.length})
        </h2>
        {rows.length === 0 ? (
          <p className="text-base">
            <Txt k="balanceNoneSub" />
          </p>
        ) : (
          <ol className="flex flex-col gap-2">
            {rows.map((row) => {
              const voided = h.voided.has(row.id)
              return (
                <li key={row.id} className={`flex items-start gap-3 rounded-xl border-2 border-slate-50 bg-slate-950 p-3 ${voided ? 'opacity-60' : ''}`}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-200 text-amber-400" aria-hidden>
                    {row.kind === 'payment' ? <IndianRupee className="size-5" /> : row.kind === 'void' ? <Undo2 className="size-5" /> : <CalendarCheck className="size-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`text-base font-bold [overflow-wrap:anywhere] ${voided ? 'line-through' : ''}`} dir="auto">
                      {hideAmounts && row.kind === 'payment' ? t('amountHidden', language) : entryText(row, chain, unit, language)}
                      {voided && <span className="ml-2 text-sm font-normal no-underline">({t('rowVoided', language)})</span>}
                    </p>
                    <p className="text-sm">
                      {dayText(row.day, language)} · #{row.seq} · {confirmationText(row, pact, language)}
                    </p>
                  </div>
                  {row.kind !== 'void' && !voided && !current && (
                    <button
                      type="button"
                      aria-label={t('markWrongRow', language, { what: `${entryText(row, chain, unit, language)}, ${dayText(row.day, language)}` })}
                      onClick={() => setVoidTarget(row)}
                      className="min-h-10 max-w-[40%] rounded-xl px-2 text-right text-sm font-bold text-rose-400 underline underline-offset-4">
                      <Txt k="markWrong" />
                    </button>
                  )}
                </li>
              )
            })}
          </ol>
        )}
      </section>

      <nav className="flex flex-col gap-2" aria-label={t('hisaabTitle', language)}>
        {sharing ? (
          <div className="flex flex-col gap-2 rounded-xl border-2 border-slate-50 p-3" role="group" aria-label={t('shareStatement', language)}>
            <p className="font-bold">
              <Txt k="shareStatement" />
            </p>
            {(['whatsapp', 'telegram', 'share', 'copy'] as const).map((via) => (
              <Button
                key={via}
                variant={via === 'whatsapp' ? 'primary' : 'secondary'}
                block
                onClick={() =>
                  void onShare(h, via).then(() => {
                    if (via === 'copy') setNotice(t('shareCopied', language))
                  })
                }
              >
                <Txt k={via === 'whatsapp' ? 'viaWhatsapp' : via === 'telegram' ? 'viaTelegram' : via === 'share' ? 'viaShare' : 'shareCopyText'} />
              </Button>
            ))}
            <Button variant="ghost" block onClick={() => setSharing(false)}>
              <Txt k="close" />
            </Button>
          </div>
        ) : (
          <Button variant="secondary" block onClick={() => setSharing(true)} icon={<Send className="size-5" aria-hidden />}>
            <Txt k="shareStatement" />
          </Button>
        )}
        <Button variant="secondary" block onClick={onPaper} icon={<FileText className="size-5" aria-hidden />}>
          <Txt k="printPaper" />
        </Button>
        <Button variant="ghost" block onClick={onOpenReceipt} icon={<Receipt className="size-5" aria-hidden />}>
          <Txt k="openReceipt" />
        </Button>
        <Button variant="ghost" block onClick={onBack}>
          <Txt k="back" />
        </Button>
      </nav>

      {payForm && (
        <PaymentDialog
          onCancel={() => setPayForm(false)}
          onDone={(amount, advance, day) => {
            setPayForm(false)
            queue([{ kind: 'payment', day, amount, paymentKind: advance ? 'advance' : 'wage' }])
          }}
          defaultAmount={h.balance > 0 ? h.balance : pact.contract.rate_amount}
          defaultAdvance={h.status === 'not-started' || h.balance <= 0}
        />
      )}

      {voidTarget && (
        <ConfirmDialog
          title={t('markWrongTitle', language)}
          body={`${entryText(voidTarget, chain, unit, language)} · ${dayText(voidTarget.day, language)}. ${t('markWrongBody', language, {
            party: partyName(pact, confirmer({ kind: 'void', voidsRow: voidTarget }), language),
          })}`}
          confirmLabel={t('markWrongYes', language)}
          cancelLabel={t('keepIt', language)}
          onConfirm={() => startVoid(voidTarget)}
          onCancel={() => setVoidTarget(null)}
        />
      )}
    </div>
  )
}

function PaymentDialog({
  onCancel,
  onDone,
  defaultAmount,
  defaultAdvance,
}: {
  onCancel: () => void
  onDone: (amount: number, advance: boolean, day: string) => void
  defaultAmount: number
  defaultAdvance: boolean
}) {
  const language = useLanguage()
  const ref = useRef<HTMLDialogElement>(null)
  const [amount, setAmount] = useState(String(defaultAmount))
  const [advance, setAdvance] = useState(defaultAdvance)
  const [day, setDay] = useState(dayKey(new Date()))
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
    return () => opener?.focus?.()
  }, [])
  // Whole rupees: "12.5" is rounded, never read as 125; a minus sign or an absurd figure is refused, not "fixed".
  const cleaned = amount.replace(/[,\s₹]/g, '')
  const malformed = /-/.test(cleaned) || !/^\d*(\.\d+)?$/.test(cleaned)
  const parsed = malformed ? 0 : Math.round(Number(cleaned))
  const tooBig = parsed > 10_000_000
  const value = tooBig ? 0 : parsed
  const days = [0, 1, 2, 3, 4, 5, 6].map((n) => dayKey(addDays(new Date(), -n)))
  return (
    <dialog
      ref={ref}
      aria-labelledby="pay-title"
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
      className="m-auto w-full max-w-md border-2 border-slate-50 bg-slate-900 p-0 text-slate-50 shadow-[0_6px_0_#1e1712] backdrop:bg-black/70"
    >
      <form
        className="flex flex-col gap-4 p-5"
        onSubmit={(e) => {
          e.preventDefault()
          if (value > 0) onDone(value, advance, day)
        }}
      >
        <h2 id="pay-title" className="text-xl font-bold">
          <Txt k="paymentFormTitle" />
        </h2>
        <label className="flex flex-col gap-1 font-bold">
          <Txt k="amountLabel" />
          <span className="flex items-center gap-2 rounded-xl border-2 border-slate-50 px-3 focus-within:outline-4 focus-within:outline-offset-2 focus-within:outline-slate-50">
            <span className="text-2xl" aria-hidden>
              ₹
            </span>
            <input
              inputMode="numeric"
              autoFocus
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="min-h-14 w-full bg-transparent text-2xl font-black outline-none"
            />
          </span>
        </label>
        {(malformed || tooBig || cleaned.includes('.')) && amount.trim() !== '' && (
          <p role="alert" className="font-bold text-rose-400">
            <Txt k={tooBig ? 'amountTooBig' : 'amountWhole'} />
          </p>
        )}
        <label className="flex min-h-12 items-center gap-3 text-base">
          <input type="checkbox" checked={advance} onChange={(e) => setAdvance(e.target.checked)} className="size-6" />
          <Txt k="advanceToggle" />
        </label>
        <label className="flex flex-col gap-1 font-bold">
          <Txt k="whichDay" />
          <select value={day} onChange={(e) => setDay(e.target.value)} className="min-h-12 rounded-xl border-2 border-slate-50 bg-slate-900 px-3">
            {days.map((d) => (
              <option key={d} value={d}>
                {dayText(d, language)}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" size="lg" block disabled={!(value > 0)}>
          {value > 0 ? rowText({ kind: 'payment', amount: value, paymentKind: advance ? 'advance' : 'wage' }, 'per_day', language) : <Txt k="paymentFormTitle" />}
        </Button>
        <Button variant="ghost" block onClick={onCancel}>
          <Txt k="cancel" />
        </Button>
      </form>
    </dialog>
  )
}
