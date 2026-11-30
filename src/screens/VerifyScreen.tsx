import { useEffect, useState } from 'react'
import { Button } from '../components/Button'
import { ScreenHeading, Txt } from '../components/ui'
import { usePrefs } from '../components/prefs'
import { fieldLabel, formatRate, formatTimestamp } from '../i18n/format'
import { useLanguage } from '../i18n/LanguageContext'
import { t, type UiKey } from '../i18n/ui'
import { canScanQr, checkReceipt, scanQrFromImage, shortCode, type ReceiptCheck } from '../services/receipt/code'
import type { SealedPact } from '../types/pact'

interface VerifyScreenProps {
  pacts: SealedPact[]
  /** Code arriving through a #verify= link. */
  initialCode: string | null
  onHome: () => void
}

/** Rupee amounts written in the message text that differ from the verified amount (the text can be edited; the code cannot). */
function messageMismatch(text: string, verified: number): string | null {
  const withoutCode = text.replace(/ZB[01]\.[A-Za-z0-9_-]+/g, '')
  const amounts = [...withoutCode.matchAll(/₹\s?([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, ''))).filter((n) => n > 0)
  const wrong = amounts.find((n) => n !== verified)
  return wrong ? `₹${wrong.toLocaleString('en-IN')}` : null
}

const LOCAL_KEYS: Record<'same' | 'different' | 'not-found', UiKey> = {
  same: 'checkLocalSame',
  different: 'checkLocalDifferent',
  'not-found': 'checkLocalNone',
}

/** Check a receipt received from someone else: do its terms still match their fingerprint? */
export function VerifyScreen({ pacts, initialCode, onHome }: VerifyScreenProps) {
  const language = useLanguage()
  const { announce } = usePrefs()
  const [text, setText] = useState(initialCode ?? '')
  const [result, setResult] = useState<ReceiptCheck | null>(null)
  const [scanError, setScanError] = useState(false)
  const [shortResult, setShortResult] = useState<{ id: string | null } | null>(null)

  const verdictKey = (check: ReceiptCheck, input: string): UiKey =>
    check.status === 'intact' ? 'checkIntact' : check.status === 'altered' ? 'checkAltered' : /ZB[01]\./.test(input) ? 'checkBroken' : 'checkInvalid'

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
    const check = await checkReceipt(input, pacts)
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
        <label htmlFor="receipt-text" className="text-base font-medium">
          <Txt k="pasteLabel" />
        </label>
        <textarea
          id="receipt-text"
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="rounded-2xl border-[1.5px] border-transparent bg-slate-800 focus:border-slate-50 focus:outline-none p-3 text-base"
        />
        <Button size="lg" block type="submit" disabled={!text.trim()}>
          <Txt k="check" />
        </Button>
      </form>

      {canScanQr() ? (
        <label className="flex flex-col gap-1 text-base font-medium">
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
        <p role="status" className="text-lg font-medium">
          {shortResult.id ? <Txt k="shortFound" vars={{ id: shortResult.id }} /> : <Txt k="shortNotFound" />}
        </p>
      )}

      {result && (
        <section aria-labelledby="result-heading" className="flex flex-col gap-2">
          {result.status !== 'invalid' && result.local === 'different' && (
            <p role="alert" className="text-xl font-medium">
              ⚠ <Txt k="checkLocalDifferent" />
            </p>
          )}
          <h2 id="result-heading" className="text-xl font-medium">
            {result.status === 'intact' && result.signed === 'valid' ? '✓ ' : '⚠ '}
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
                <p className="text-lg font-medium">
                  <Txt k={LOCAL_KEYS[result.local]} />
                </p>
              )}
              {messageMismatch(text, result.payload.contract.rate_amount) && (
                <p role="alert" className="text-lg font-medium">
                  {t('messageMismatch', language, { amount: messageMismatch(text, result.payload.contract.rate_amount)! })}
                </p>
              )}
              <p className="text-base">
                <Txt k="onlyCodeCounts" />
              </p>
              <dl className="flex flex-col gap-1 text-lg">
                <div>
                  <dt className="inline font-medium">{t('receiptTitle', language, { id: '' }).trim()}</dt>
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
                    <dt className="inline font-medium">{fieldLabel(field, language)}: </dt>
                    <dd className="inline">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-base">
                <Txt k={result.signed === 'valid' ? 'signLimit' : 'checkLimit'} />
              </p>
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
