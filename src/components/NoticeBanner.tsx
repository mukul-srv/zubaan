import { AlertTriangle, Info, X, XCircle } from 'lucide-react'
import { useLanguage } from '../i18n/LanguageContext'
import { t, type UiKey } from '../i18n/ui'
import type { Notice } from '../machine/pactMachine'

const TONES = {
  error: { box: 'border-rose-400 bg-rose-950 text-slate-50', Icon: XCircle },
  warning: { box: 'border-amber-400 bg-amber-950 text-slate-50', Icon: AlertTriangle },
  info: { box: 'border-sky-400 bg-sky-950 text-sky-50', Icon: Info },
} as const

interface NoticeBannerProps {
  notice: Notice
  onDismiss: () => void
}

export function NoticeBanner({ notice, onDismiss }: NoticeBannerProps) {
  const language = useLanguage()
  const { box, Icon } = TONES[notice.tone]
  const title = notice.titleKey ? t(notice.titleKey as UiKey, language) : notice.title
  const body = notice.bodyKey ? t(notice.bodyKey as UiKey, language) : notice.body
  return (
    <div role="alert" className={`no-print flex items-start gap-3 rounded-xl border-2 p-4 ${box}`}>
      <Icon className="mt-0.5 size-6 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-bold">{title}</p>
        {body && <p className="mt-1 text-base opacity-90">{body}</p>}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="-m-2 grid size-12 shrink-0 place-items-center rounded-xl hover:bg-slate-800"
        aria-label={t('dismiss', language)}
      >
        <X className="size-6" />
      </button>
    </div>
  )
}
