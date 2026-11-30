import { House, MessageCircleQuestion, ScrollText, ShieldCheck, type LucideIcon } from 'lucide-react'
import { useLanguage } from '../i18n/LanguageContext'
import { t, type UiKey } from '../i18n/ui'

export type NavTab = 'home' | 'agreements' | 'ask' | 'check'

const TABS: { id: NavTab; icon: LucideIcon; label: UiKey }[] = [
  { id: 'home', icon: House, label: 'navHome' },
  { id: 'agreements', icon: ScrollText, label: 'navAgreements' },
  { id: 'ask', icon: MessageCircleQuestion, label: 'navAsk' },
  { id: 'check', icon: ShieldCheck, label: 'navCheck' },
]

/** Four big, labelled tabs at the thumb's reach; hidden while an agreement is being made. */
export function BottomNav({ current, onGo }: { current: NavTab | null; onGo: (tab: NavTab) => void }) {
  const language = useLanguage()
  return (
    <nav aria-label={t('mainNav', language)} className="no-print sticky bottom-0 z-30 -mx-4 mt-2 border-t-[3px] border-amber-400 bg-slate-900/95 px-2 pt-1 pb-[max(0.25rem,var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))] backdrop-blur">
      <ul className="grid grid-cols-4 gap-1">
        {TABS.map(({ id, icon: Icon, label }) => {
          const active = current === id
          return (
            <li key={id} className="min-w-0">
              <button
                type="button"
                onClick={() => onGo(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-14 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-md px-0.5 text-center text-[0.8rem] leading-tight font-bold [overflow-wrap:anywhere] hyphens-auto transition-colors ${active ? 'text-amber-400' : 'text-slate-400'}`}
              >
                <span className={`grid h-7 w-12 place-items-center rounded-full transition-colors ${active ? 'bg-amber-200' : ''}`}>
                  <Icon className="size-5" strokeWidth={active ? 2.6 : 2} aria-hidden />
                </span>
                {t(label, language)}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
