import { CheckCircle2, CloudDownload, Cpu, Loader2, MinusCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ENGINE_LABELS } from '../i18n/labels'
import { useLanguage } from '../i18n/LanguageContext'
import { t, type UiKey } from '../i18n/ui'
import { downloadOnDeviceModel, engineStatuses } from '../services/understanding'
import type { EngineStatus } from '../services/understanding/engines'
import type { AppSettings, Language, UnderstandingMode } from '../types/pact'
import { Bi } from './Bi'

interface UnderstandingSettingsProps {
  draft: AppSettings
  onChange: (patch: Partial<AppSettings>) => void
}

const MODES: { value: UnderstandingMode; title: UiKey; detail: UiKey }[] = [
  { value: 'auto', title: 'modeAuto', detail: 'modeAutoDetail' },
  { value: 'basic', title: 'modeBasic', detail: 'modeBasicDetail' },
]

const STATUS_KEYS: Record<EngineStatus['status'], UiKey> = {
  available: 'statusAvailable',
  downloadable: 'statusDownloadable',
  downloading: 'statusDownloading',
  unavailable: 'statusUnavailable',
}

const REASON_KEYS: Record<string, UiKey> = {
  deviceNotEligible: 'reasonDeviceNotEligible',
  appleIntelligenceNotEnabled: 'reasonAiNotEnabled',
  modelNotReady: 'reasonModelNotReady',
  unsupported: 'reasonUnsupported',
  requiresIOS26: 'reasonRequiresIos26',
  'plugin-error': 'reasonPluginError',
  'key-not-set': 'reasonKeyNotSet',
}

function reasonText(status: EngineStatus, language: Language): string | null {
  if (!status.reason || status.reason === 'not-native' || status.reason === 'no-prompt-api') return null
  const key = REASON_KEYS[status.reason]
  return key ? t(key, language) : status.reason
}

export function UnderstandingSettings({ draft, onChange }: UnderstandingSettingsProps) {
  const language = useLanguage()
  const [statuses, setStatuses] = useState<EngineStatus[] | null>(null)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    let cancelled = false
    void engineStatuses(draft).then((s) => !cancelled && setStatuses(s))
    return () => {
      cancelled = true
    }
  }, [draft])

  const startDownload = async () => {
    setDownloading(true)
    try {
      await downloadOnDeviceModel()
      setStatuses(await engineStatuses(draft))
    } finally {
      setDownloading(false)
    }
  }

  const visible = (statuses ?? []).filter((s) => s.reason !== 'not-native' && s.reason !== 'no-prompt-api')

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 flex items-center gap-2 text-lg font-bold">
        <Cpu className="size-5 text-amber-400" aria-hidden />
        <Bi k="understanding" />
      </legend>
      {MODES.map((m) => (
        <label
          key={m.value}
          className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border-2 p-4 ${
            draft.understandingMode === m.value ? 'border-amber-400 bg-amber-400/10' : 'border-slate-700'
          }`}
        >
          <input
            type="radio"
            name="understanding"
            value={m.value}
            checked={draft.understandingMode === m.value}
            onChange={() => onChange({ understandingMode: m.value })}
            className="size-6 accent-amber-400"
          />
          <span>
            <span className="block font-bold">{t(m.title, language)}</span>
            <span className="block text-base text-slate-400">{t(m.detail, language)}</span>
          </span>
        </label>
      ))}

      <div className="rounded-2xl bg-slate-950 p-3" aria-live="polite">
        <p className="text-sm font-bold tracking-wide text-slate-400 uppercase">{t('onThisDevice', language)}</p>
        {statuses === null && <Loader2 className="mt-2 size-5 animate-spin text-slate-400" aria-label="Checking" />}
        {statuses !== null && visible.length === 0 && (
          <p className="mt-2 flex items-center gap-2 text-base text-slate-300">
            <MinusCircle className="size-5 shrink-0 text-slate-500" aria-hidden />
            {t('noOnDeviceAi', language)}
          </p>
        )}
        <ul className="mt-2 flex flex-col gap-2">
          {visible.map((s) => (
            <li key={s.engine} className="flex flex-col gap-1">
              <span className="flex items-center gap-2 text-base">
                {s.status === 'available' ? (
                  <CheckCircle2 className="size-5 shrink-0 text-emerald-400" aria-hidden />
                ) : (
                  <MinusCircle className="size-5 shrink-0 text-slate-500" aria-hidden />
                )}
                <span className="font-semibold">{ENGINE_LABELS[s.engine].name}</span>
                <span className="text-slate-400">· {t(STATUS_KEYS[s.status], language)}</span>
              </span>
              {reasonText(s, language) && <span className="pl-7 text-sm text-slate-400">{reasonText(s, language)}</span>}
              {s.status === 'downloadable' && s.engine === 'gemini-nano' && (
                <button
                  type="button"
                  onClick={() => void startDownload()}
                  disabled={downloading}
                  className="ml-7 inline-flex min-h-12 items-center gap-2 self-start rounded-xl border-2 border-sky-400 px-4 font-semibold text-sky-100 disabled:opacity-50"
                >
                  {downloading ? <Loader2 className="size-5 animate-spin" /> : <CloudDownload className="size-5" />}
                  {t('downloadNano', language)}
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </fieldset>
  )
}
