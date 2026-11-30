import { AlertTriangle, Info, X, XCircle } from 'lucide-react'
import type { Notice } from '../machine/pactMachine'

const TONES = {
  error: { box: 'border-rose-400 bg-rose-950/70 text-rose-50', Icon: XCircle },
  warning: { box: 'border-amber-400 bg-amber-950/70 text-amber-50', Icon: AlertTriangle },
  info: { box: 'border-sky-400 bg-sky-950/70 text-sky-50', Icon: Info },
} as const

interface NoticeBannerProps {
  notice: Notice
  onDismiss: () => void
}

export function NoticeBanner({ notice, onDismiss }: NoticeBannerProps) {
  const { box, Icon } = TONES[notice.tone]
  return (
    <div role="alert" className={`flex items-start gap-3 rounded-2xl border-2 p-4 ${box}`}>
      <Icon className="mt-0.5 size-6 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-bold">{notice.title}</p>
        <p className="mt-1 text-base opacity-90">{notice.body}</p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="-m-2 grid size-12 shrink-0 place-items-center rounded-xl hover:bg-white/10"
        aria-label="Dismiss / Band karein"
      >
        <X className="size-6" />
      </button>
    </div>
  )
}
