import { AlertTriangle, CircleHelp, GitBranch, Smartphone, Sparkles } from 'lucide-react'
import { ENGINE_LABELS } from '../i18n/labels'
import { useLanguage } from '../i18n/LanguageContext'
import type { ExtractionTier, PactInsights, ParserEngine } from '../types/pact'
import { Bi } from './Bi'

interface InsightsPanelProps {
  engine: ParserEngine
  tier: ExtractionTier
  insights: PactInsights
}

/** What the language model understood — or a clear warning that only basic rules were used. */
export function InsightsPanel({ engine, tier, insights }: InsightsPanelProps) {
  const language = useLanguage()
  const label = ENGINE_LABELS[engine]

  if (tier === 'basic') {
    return (
      <section role="note" className="flex items-start gap-3 rounded-3xl border-2 border-amber-500 bg-amber-500/10 p-4">
        <AlertTriangle className="mt-0.5 size-6 shrink-0 text-amber-400" aria-hidden />
        <div className="text-base text-amber-50">
          <p className="font-bold">
            <Bi k="basicExtraction" />
          </p>
          <p className="mt-1 text-amber-100/90">
            {language === 'english'
              ? 'No on-device AI on this phone, so simple rules filled the card. Check every term carefully before agreeing.'
              : language === 'hindi'
                ? 'इस फ़ोन पर AI उपलब्ध नहीं, इसलिए सीधे नियमों से भरा गया। सहमति से पहले हर शर्त ध्यान से जाँचें।'
                : 'Is phone par AI uplabdh nahi, isliye seedhe niyamon se bhara gaya. Sehmati se pehle har shart dhyan se jaanchein.'}
          </p>
        </div>
      </section>
    )
  }

  const empty = !insights.summary && insights.conditions.length === 0 && insights.unclear.length === 0
  return (
    <section aria-labelledby="insights-heading" className="flex flex-col gap-3 rounded-3xl border-2 border-sky-400/60 bg-sky-400/10 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="insights-heading" className="flex items-center gap-2 text-lg font-bold text-sky-100">
          <Sparkles className="size-6 text-sky-300" aria-hidden />
          <Bi k="aiUnderstood" />
        </h2>
        <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-slate-900 px-3 text-sm font-semibold text-sky-200">
          <Smartphone className="size-4" aria-hidden />
          {label.name} · {label.where[language]}
        </span>
      </div>

      {insights.summary && <p className="text-lg leading-relaxed text-slate-50">{insights.summary}</p>}

      {insights.conditions.length > 0 && (
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold tracking-wide text-sky-200 uppercase">
            <GitBranch className="size-4" aria-hidden />
            <Bi k="conditions" />
          </h3>
          <ul className="mt-1 flex flex-col gap-1">
            {insights.conditions.map((c) => (
              <li key={c} className="rounded-xl bg-slate-900/70 px-3 py-2 text-base text-slate-100">
                {c}
              </li>
            ))}
          </ul>
        </div>
      )}

      {insights.unclear.length > 0 && (
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold tracking-wide text-amber-300 uppercase">
            <CircleHelp className="size-4" aria-hidden />
            <Bi k="confirmThese" />
          </h3>
          <ul className="mt-1 flex flex-col gap-1">
            {insights.unclear.map((u) => (
              <li key={u} className="rounded-xl border-2 border-amber-500/50 bg-amber-500/10 px-3 py-2 text-base text-amber-50">
                {u}
              </li>
            ))}
          </ul>
        </div>
      )}

      {empty && (
        <p className="text-base text-slate-300">
          {language === 'english' ? 'Terms were read by AI and are shown below.' : 'Shartein AI ne padhi hain, neeche dekhein.'}
        </p>
      )}
    </section>
  )
}
