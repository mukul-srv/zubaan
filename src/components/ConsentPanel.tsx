import { CheckCircle2, Hand, Lock, Mic, MicOff, Undo2 } from 'lucide-react'
import { formatTimestamp } from '../i18n/format'
import { useLanguage } from '../i18n/LanguageContext'
import { bilingual } from '../i18n/labels'
import type { ConsentState, Party } from '../types/pact'
import { Bi } from './Bi'

interface ConsentPanelProps {
  consent: ConsentState
  locked: boolean
  voiceSupported: boolean
  voiceOn: boolean
  voiceListening: boolean
  voiceHeard: string
  voiceRefusal: boolean
  onConsent: (party: Party) => void
  onRevoke: (party: Party) => void
  onToggleVoice: () => void
}

export function ConsentPanel({
  consent,
  locked,
  voiceSupported,
  voiceOn,
  voiceListening,
  voiceHeard,
  voiceRefusal,
  onConsent,
  onRevoke,
  onToggleVoice,
}: ConsentPanelProps) {
  const language = useLanguage()
  const nextParty: Party | null = !consent.worker ? 'worker' : !consent.employer ? 'employer' : null
  const nextLabel = nextParty ? bilingual(nextParty, language) : null

  return (
    <section aria-labelledby="consent-heading" className="flex flex-col gap-4 rounded-3xl border-2 border-slate-700 bg-slate-800/60 p-4">
      <h2 id="consent-heading" className="text-lg font-bold">
        <Bi k="consent" />
      </h2>

      {locked && (
        <p className="flex items-center gap-2 rounded-2xl bg-amber-400/15 p-3 text-base font-semibold text-amber-200">
          <Lock className="size-5 shrink-0" aria-hidden />
          <Bi k="fillPending" />
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        {(['worker', 'employer'] as const).map((party) => {
          const record = consent[party]
          return (
            <div key={party} className="flex flex-col gap-2">
              <button
                type="button"
                disabled={locked || record !== null}
                onClick={() => onConsent(party)}
                aria-pressed={record !== null}
                className={`flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border-4 p-3 text-center text-lg font-black transition-all active:scale-95 disabled:cursor-not-allowed ${
                  record
                    ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                    : locked
                      ? 'border-slate-700 bg-slate-800 text-slate-500'
                      : 'border-amber-400 bg-slate-900 text-amber-300 shadow-[0_6px_0_0_#b45309] hover:bg-slate-800'
                }`}
              >
                {record ? <CheckCircle2 className="size-9" aria-hidden /> : <Hand className="size-9" aria-hidden />}
                <Bi k={party === 'worker' ? 'workerYes' : 'employerYes'} stacked secondaryClassName="font-semibold opacity-80" />
              </button>
              {record && (
                <div className="flex items-center justify-between gap-1 text-sm text-emerald-200">
                  <span>
                    {record.method === 'voice' ? '🎙️' : '👆'} {formatTimestamp(record.at, language).split(', ').pop()}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRevoke(party)}
                    className="grid size-12 place-items-center rounded-xl text-slate-300 hover:bg-slate-700"
                    aria-label="Undo consent / Sehmati wapas lein"
                  >
                    <Undo2 className="size-5" />
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {voiceSupported && !locked && nextParty && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onToggleVoice}
            className={`flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 px-4 text-base font-bold ${
              voiceOn ? 'border-rose-400 bg-rose-500/15 text-rose-100' : 'border-slate-600 text-slate-100 hover:border-amber-400'
            }`}
          >
            {voiceOn ? <MicOff className="size-5" aria-hidden /> : <Mic className="size-5" aria-hidden />}
            {voiceOn ? 'Awaaz se sehmati band / Stop voice consent' : <Bi k="sayYes" />}
          </button>
          {voiceOn && (
            <p aria-live="polite" className="rounded-2xl bg-slate-900 p-3 text-center text-lg">
              <span className={`mr-2 inline-block size-3 rounded-full ${voiceListening ? 'animate-pulse bg-rose-500' : 'bg-slate-500'}`} aria-hidden />
              {nextLabel && (
                <span className="font-bold text-amber-300">
                  {nextLabel.primary} / {nextLabel.secondary}: “Haan” {language === 'english' ? 'or “Yes”' : 'ya “Theek hai”'}
                </span>
              )}
              {voiceHeard && <span className="mt-1 block text-base text-slate-400 italic">“{voiceHeard}”</span>}
            </p>
          )}
        </div>
      )}

      {voiceRefusal && (
        <p role="alert" className="rounded-2xl bg-rose-500/15 p-3 text-base font-semibold text-rose-200">
          “Nahi” suna gaya — shartein badal kar dobara sunein. / Heard “No” — edit the terms and read back again.
        </p>
      )}
    </section>
  )
}
