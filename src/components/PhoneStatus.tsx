import { CheckCircle2, CircleDashed, XCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ENGINE_LABELS } from '../i18n/labels'
import { synthesisLang } from '../i18n/languages'
import { useLanguage } from '../i18n/LanguageContext'
import { t, type UiKey } from '../i18n/ui'
import { deviceKeys } from '../services/receipt/signing'
import { cloudVoiceSupports } from '../services/speech/cloudVoice'
import { getSpeechEngine } from '../services/speech/recognition'
import { isSynthesisSupported } from '../services/speech/synthesis'
import { engineStatuses } from '../services/understanding'
import type { AppSettings } from '../types/pact'

type Row = { key: UiKey; ok: boolean | null; detail: string }

function megabytes(n: number): string {
  return n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`
}

/**
 * "What works on this phone": which hearing, understanding and voice engines are live here, whether receipts
 * are sealed, how much storage is used and whether the app opens offline. Nothing is sent anywhere to find out,
 * except the natural-voice check, which only runs when that setting is on.
 */
export function PhoneStatus({ settings }: { settings: AppSettings }) {
  const language = useLanguage()
  const [rows, setRows] = useState<Row[] | null>(null)

  useEffect(() => {
    let live = true
    void (async () => {
      const speech = getSpeechEngine()
      const engines = await engineStatuses(settings).catch(() => [])
      const ai = engines.find((e) => e.status === 'available')
      const natural = settings.naturalVoice ? await cloudVoiceSupports(synthesisLang(language)).catch(() => false) : false
      const keys = await deviceKeys()
      const estimate = await navigator.storage?.estimate?.().catch(() => null)
      const offline = 'serviceWorker' in navigator && !!navigator.serviceWorker.controller
      const out: Row[] = [
        { key: 'statusSpeech', ok: speech.isSupported(), detail: speech.isSupported() ? speech.name : t('statusOff', language) },
        { key: 'statusAi', ok: !!ai, detail: ai ? ENGINE_LABELS[ai.engine].name : t('statusRules', language) },
        {
          key: 'statusVoice',
          ok: natural || isSynthesisSupported(),
          detail: natural ? t('statusNatural', language) : isSynthesisSupported() ? t('statusDevice', language) : t('statusOff', language),
        },
        { key: 'statusSigning', ok: !!keys, detail: keys ? 'ECDSA P-256' : t('statusOff', language) },
        { key: 'statusStorage', ok: true, detail: estimate?.usage !== undefined ? t('statusUsed', language, { used: megabytes(estimate.usage) }) : '—' },
        { key: 'statusOffline', ok: offline, detail: offline ? t('statusOfflineReady', language) : t('statusOfflineNot', language) },
      ]
      if (live) setRows(out)
    })()
    return () => {
      live = false
    }
  }, [settings, language])

  return (
    <section aria-labelledby="status-heading" className="flex flex-col gap-3">
      <h3 id="status-heading" className="text-xl font-bold">
        {t('statusTitle', language)}
      </h3>
      {!rows ? (
        <p>{t('statusChecking', language)}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((row) => (
            <li key={row.key} className="flex items-start gap-3 rounded-xl border-2 border-slate-600 p-3">
              {row.ok === null ? (
                <CircleDashed className="mt-0.5 size-5 shrink-0" aria-hidden />
              ) : row.ok ? (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-700" aria-hidden />
              ) : (
                <XCircle className="mt-0.5 size-5 shrink-0 text-rose-400" aria-hidden />
              )}
              <span className="min-w-0">
                <span className="block font-bold">
                  {t(row.key, language)}: <span className="sr-only">{row.ok ? t('statusOn', language) : t('statusOff', language)}</span>
                </span>
                <span className="block text-base [overflow-wrap:anywhere]">{row.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
