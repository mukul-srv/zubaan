import { useEffect, useState } from 'react'
import { Button } from '../components/Button'
import { ScreenHeading, Txt } from '../components/ui'
import { usePrefs } from '../components/prefs'
import { fieldLabel, formatRate, formatTimestamp } from '../i18n/format'
import { useLanguage } from '../i18n/LanguageContext'
import { t, type UiKey } from '../i18n/ui'
import { canScanQr, checkReceipt, checkStatement, hasStatementCode, scanQrFromImage, shortCode, type ReceiptCheck, type StatementCheck } from '../services/receipt/code'
import { computeHisaab } from '../services/ledger/derive'
import { balanceText, dayText, entryText } from '../services/ledger/words'
import type { LedgerEntry, SealedPact } from '../types/pact'

interface VerifyScreenProps {
  pacts: SealedPact[]
  ledger: Record<string, LedgerEntry[]>
  /** Code arriving through a #verify= link. */
  initialCode: string | null
  onHome: () => void
}

/** Rupee amounts written in the message text that differ from the verified amount (the text can be edited; the code cannot). */
function messageMismatch(text: string, verified: number): string | null {
  const withoutCode = text.replace(/ZB(?:[01]|H1)\.[A-Za-z0-9_-]+/g, '')
  const amounts = [...withoutCode.matchAll(/₹\s?([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, ''))).filter((n) => n > 0)
  const wrong = [...new Set(amounts.filter((n) => n !== verified))]
  return wrong.length ? wrong.map((n) => `₹${n.toLocaleString('en-IN')}`).join(', ') : null
}

const LOCAL_KEYS: Record<'same' | 'different' | 'not-found', UiKey> = {
  same: 'checkLocalSame',
  different: 'checkLocalDifferent',
  'not-found': 'checkLocalNone',
}

/** Check a receipt received from someone else: do its terms still match their fingerprint? */
export function VerifyScreen({ pacts, ledger, initialCode, onHome }: VerifyScreenProps) {
  const language = useLanguage()
  const { announce } = usePrefs()
  const [text, setText] = useState(initialCode ?? '')
  const [result, setResult] = useState<ReceiptCheck | null>(null)
  const [scanError, setScanError] = useState(false)
  const [shortResult, setShortResult] = useState<{ id: string | null } | null>(null)
  const [statement, setStatement] = useState<Extract<StatementCheck, { status: 'checked' }> | null>(null)

  // The readable text of a message can be edited; when it disagrees with the code the heading must not show a tick.
  const textTampered =
    !!result &&
    result.status !== 'invalid' &&
    (statement ? statementTextWrong(text, statement) : !!messageMismatch(text, result.payload.contract.rate_amount))
  const verdictKey = (check: ReceiptCheck, input: string): UiKey =>
    check.status === 'intact' ? 'checkIntact' : check.status === 'altered' ? 'checkAltered' : /ZB[01H]1?\./.test(input) ? 'checkBroken' : 'checkInvalid'

  const run = async (input: string) => {
    const short = input.trim().toUpperCase()
    if (/^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/.test(short)) {
      const match = pacts.find((p) => shortCode(p.fingerprint) === short)
      setResult(null)
      setShortResult({ id: match?.id ?? null })
      announce(match ? t('shortFound', language, { id: match.id }) : t('shortNotFound', language))
      return
    }
    setShortResult(null)
    let check: ReceiptCheck
    setStatement(null)
    if (hasStatementCode(input)) {
      const st = await checkStatement(input, pacts, ledger)
      check = st.status === 'checked' ? st.receipt : { status: 'invalid' }
      if (st.status === 'checked') setStatement(st)
    } else {
      check = await checkReceipt(input, pacts)
    }
    setResult(check)
    announce(
      check.status === 'intact' && check.signed === 'valid'
        ? t('signedBy', language, { key: check.keyId ?? '' })
        : check.status === 'intact'
          ? t('unsignedWarn', language)
          : t(verdictKey(check, input), language),
      { speak: true },
    )
  }

  useEffect(() => {
    if (initialCode) void run(initialCode)
    // run once for a code that arrived by link
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode])

  return (
    <div className="flex flex-col gap-5">
      <ScreenHeading>
        <Txt k="verifyTitle" />
      </ScreenHeading>
      <p className="text-lg">
        <Txt k="verifyHint" />
      </p>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          void run(text)
        }}
      >
        <label htmlFor="receipt-text" className="text-base font-semibold">
          <Txt k="pasteLabel" />
        </label>
        <textarea
          id="receipt-text"
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="rounded-md border-[3px] border-amber-400 bg-slate-950 p-3 text-base"
        />
        <Button size="lg" block type="submit" disabled={!text.trim()}>
          <Txt k="check" />
        </Button>
      </form>

      {canScanQr() ? (
        <label className="flex flex-col gap-1 text-base font-semibold">
          <Txt k="choosePhoto" />
          <input
            type="file"
            accept="image/*"
            capture="environment"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              const code = await scanQrFromImage(file)
              setScanError(!code)
              if (code) {
                setText(code)
                void run(code)
              }
            }}
          />
          {scanError && (
            <span role="alert">
              <Txt k="checkInvalid" />
            </span>
          )}
        </label>
      ) : (
        <p className="text-base">
          <Txt k="noScan" />
        </p>
      )}

      {shortResult && (
        <p role="status" className="text-lg font-semibold">
          {shortResult.id ? <Txt k="shortFound" vars={{ id: shortResult.id }} /> : <Txt k="shortNotFound" />}
        </p>
      )}

      {result && (
        <section aria-labelledby="result-heading" className="flex flex-col gap-2">
          {result.status !== 'invalid' && result.local === 'different' && (
            <p role="alert" className="text-xl font-bold">
              ⚠ <Txt k="checkLocalDifferent" />
            </p>
          )}
          <h2 id="result-heading" className="text-xl font-bold">
            {result.status === 'intact' && result.signed === 'valid' && !textTampered ? '✓ ' : '⚠ '}
            {result.status === 'intact' && result.signed === 'valid' ? (
              <Txt k="signedBy" vars={{ key: result.keyId ?? '' }} />
            ) : result.status === 'intact' ? (
              <Txt k="unsignedWarn" />
            ) : (
              <Txt k={verdictKey(result, text)} />
            )}
          </h2>
          {result.status !== 'invalid' && (
            <>
              {result.local !== 'different' && (
                <p className="text-lg font-semibold">
                  <Txt k={LOCAL_KEYS[result.local]} />
                </p>
              )}
              {!statement && messageMismatch(text, result.payload.contract.rate_amount) && (
                <p role="alert" className="text-lg font-semibold">
                  {t('messageMismatch', language, { amount: messageMismatch(text, result.payload.contract.rate_amount)! })}
                </p>
              )}
              <p className="text-base">
                <Txt k="onlyCodeCounts" />
              </p>
              <dl className="flex flex-col gap-1 text-lg">
                <div>
                  <dt className="inline font-semibold">{t('receiptTitle', language, { id: '' }).trim()}</dt>
                  <dd className="inline">{result.payload.id} · {formatTimestamp(result.payload.createdAt, language)}</dd>
                </div>
                {(
                  [
                    ['worker_name', result.payload.contract.worker_name ?? '—'],
                    ['employer_name', result.payload.contract.employer_name ?? '—'],
                    ['trade', result.payload.contract.trade],
                    ['rate_amount', formatRate(result.payload.contract.rate_amount, result.payload.contract.rate_unit, language) ?? '—'],
                    ['duration', result.payload.contract.duration],
                    ['settlement_day', result.payload.contract.settlement_day ?? t('settlementLaterValue', language)],
                    ['perks', result.payload.contract.perks.join(', ') || '—'],
                  ] as const
                ).map(([field, value]) => (
                  <div key={field}>
                    <dt className="inline font-semibold">{fieldLabel(field, language)}: </dt>
                    <dd className="inline">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-base">
                <Txt k={result.signed === 'valid' ? 'signLimit' : 'checkLimit'} />
              </p>
              {statement && <StatementResult statement={statement} text={text} />}
            </>
          )}
        </section>
      )}

      <Button variant="ghost" block onClick={onHome}>
        <Txt k="home" />
      </Button>
    </div>
  )
}

/** Rupee amounts in the message text that the verified account does not contain (the text can be edited; the code cannot). */
function statementMismatch(text: string, allowed: Set<number>): string | null {
  const withoutCode = text.replace(/ZB(?:[01]|H1)\.[A-Za-z0-9_-]+/g, '')
  const wrong = [...new Set([...withoutCode.matchAll(/₹\s?([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, ''))).filter((n) => n > 0 && !allowed.has(n)))]
  return wrong.length ? wrong.map((n) => `₹${n.toLocaleString('en-IN')}`).join(', ') : null
}

function statementTextWrong(text: string, statement: Extract<StatementCheck, { status: 'checked' }>): boolean {
  const receipt = statement.receipt.payload
  const pact = { ...receipt, recordingId: null, peaks: [], parserEngine: 'heuristic' } as unknown as SealedPact
  const h = computeHisaab(pact, statement.rows.slice(0, statement.chain.verified))
  const allowed = new Set<number>([receipt.contract.rate_amount, h.earned, h.paid, h.advances, Math.abs(h.balance), h.rate])
  for (const r of statement.rows) if (r.amount) allowed.add(r.amount)
  return !!statementMismatch(text, allowed)
}

function StatementResult({ statement, text }: { statement: Extract<StatementCheck, { status: 'checked' }>; text: string }) {
  const language = useLanguage()
  const receipt = statement.receipt.payload
  const pact = { ...receipt, recordingId: null, peaks: [], parserEngine: 'heuristic' } as unknown as SealedPact
  const h = computeHisaab(pact, statement.rows.slice(0, statement.chain.verified))
  const unit = receipt.contract.rate_unit
  const { chain } = statement
  const allowed = new Set<number>([receipt.contract.rate_amount, h.earned, h.paid, h.advances, Math.abs(h.balance), h.rate])
  for (const r of statement.rows) if (r.amount) allowed.add(r.amount)
  const mismatch = statementMismatch(text, allowed)
  return (
    <section aria-labelledby="stmt-heading" className="mt-3 flex flex-col gap-2 rounded-md border-[3px] border-amber-400 p-4">
      <h3 id="stmt-heading" className="text-lg font-bold">
        <Txt k="stmtHeading" />
      </h3>
      <p className={`text-base ${chain.ok ? '' : 'font-bold text-rose-400'}`} role={chain.ok ? undefined : 'alert'}>
        {chain.ok
          ? chain.signers.length
            ? t('chainOk', language, { n: chain.verified, key: chain.signers.join(', ') })
            : t('chainOkUnsigned', language, { n: chain.verified })
          : t('chainBroken', language, { seq: chain.problem?.seq ?? 0, n: chain.verified })}
      </p>
      {statement.local !== 'not-found' && (
        <p className={`text-base ${statement.local === 'differs' ? 'font-bold' : ''}`}>
          <Txt k={statement.local === 'same' ? 'stmtLocalSame' : statement.local === 'longer-here' ? 'stmtLocalLonger' : 'stmtLocalDiffers'} />
        </p>
      )}
      {mismatch && (
        <p role="alert" className="rounded-md border-[3px] border-rose-400 bg-rose-950 p-3 text-lg font-bold">
          {t('messageMismatch', language, { amount: mismatch })}
        </p>
      )}
      <p className="text-xl font-black">{balanceText(h, pact, language)}</p>
      <ol className="flex flex-col gap-1 text-base">
        {statement.rows.slice(0, chain.verified).filter((r) => !h.voided.has(r.id)).map((r) => (
          <li key={r.id}>
            {dayText(r.day, language)}: {entryText(r, statement.rows, unit, language)}
          </li>
        ))}
      </ol>
    </section>
  )
}
