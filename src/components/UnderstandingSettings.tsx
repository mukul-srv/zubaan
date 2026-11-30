import { CheckCircle2, CloudDownload, Cpu, Loader2, MinusCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ENGINE_LABELS } from '../i18n/labels'
import { useLanguage } from '../i18n/LanguageContext'
import { downloadOnDeviceModel, engineStatuses } from '../services/understanding'
import type { EngineStatus } from '../services/understanding/engines'
import type { AppSettings, UnderstandingMode } from '../types/pact'
import { Bi } from './Bi'

interface UnderstandingSettingsProps {
  draft: AppSettings
  onChange: (patch: Partial<AppSettings>) => void
}

const MODES: { value: UnderstandingMode; title: string; detail: string }[] = [
  {
    value: 'auto',
    title: 'Auto — phone ka AI pehle',
    detail: 'Apple Intelligence / Gemini Nano phone par hi samjhega; na ho to cloud (key ho to), phir basic niyam. On-device AI first.',
  },
  { value: 'basic', title: 'Sirf basic niyam', detail: 'Hamesha offline rules. Basic rules only.' },
]

const STATUS_TEXT: Record<EngineStatus['status'], string> = {
  available: 'Taiyaar / Ready',
  downloadable: 'Download karna hoga / Needs download',
  downloading: 'Download ho raha hai / Downloading',
  unavailable: 'Uplabdh nahi / Not available',
}

function reasonText(status: EngineStatus): string | null {
  switch (status.reason) {
    case 'deviceNotEligible':
      return 'Yeh device Apple Intelligence support nahi karta / Device not eligible'
    case 'appleIntelligenceNotEnabled':
      return 'Settings → Apple Intelligence chalu karein / Turn on Apple Intelligence'
    case 'modelNotReady':
      return 'Model abhi taiyaar ho raha hai / Model still preparing'
    case 'unsupported':
      return 'Is phone mein AICore / Gemini Nano nahi hai / This phone does not support it'
    case 'requiresIOS26':
      return 'iOS 26 aur Apple Intelligence wala iPhone chahiye / Needs iOS 26 with Apple Intelligence'
    case 'plugin-error':
      return 'Phone AI se baat nahi ho paayi / Could not reach on-device AI'
    case 'key-not-set':
      return 'Key not set'
    case 'not-native':
    case 'no-prompt-api':
      return null
    default:
      return status.reason ?? null
  }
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
            <span className="block font-bold">{m.title}</span>
            <span className="block text-base text-slate-400">{m.detail}</span>
          </span>
        </label>
      ))}

      <div className="rounded-2xl bg-slate-950 p-3" aria-live="polite">
        <p className="text-sm font-bold tracking-wide text-slate-400 uppercase">Is device par / On this device</p>
        {statuses === null && <Loader2 className="mt-2 size-5 animate-spin text-slate-400" aria-label="Checking" />}
        {statuses !== null && visible.length === 0 && (
          <p className="mt-2 flex items-center gap-2 text-base text-slate-300">
            <MinusCircle className="size-5 shrink-0 text-slate-500" aria-hidden />
            {language === 'english'
              ? 'No on-device AI here — basic rules (or cloud with a key) will be used.'
              : 'Yahan on-device AI nahi — basic niyam (ya key ho to cloud) use honge.'}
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
                <span className="text-slate-400">· {STATUS_TEXT[s.status]}</span>
              </span>
              {reasonText(s) && <span className="pl-7 text-sm text-slate-400">{reasonText(s)}</span>}
              {s.status === 'downloadable' && s.engine === 'gemini-nano' && (
                <button
                  type="button"
                  onClick={() => void startDownload()}
                  disabled={downloading}
                  className="ml-7 inline-flex min-h-12 items-center gap-2 self-start rounded-xl border-2 border-sky-400 px-4 font-semibold text-sky-100 disabled:opacity-50"
                >
                  {downloading ? <Loader2 className="size-5 animate-spin" /> : <CloudDownload className="size-5" />}
                  Gemini Nano download karein
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </fieldset>
  )
}
