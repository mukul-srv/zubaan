import { Mic, Send } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { usePrefs } from '../components/prefs'
import { ScreenHeading, Txt } from '../components/ui'
import { useSentence } from '../hooks/useSentence'
import { synthesisLang } from '../i18n/languages'
import { useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import { answerQuestion, type AskAnswer } from '../services/ask/ask'
import { cancelSpeech, speak } from '../services/speech/synthesis'
import type { LedgerEntry, SealedPact } from '../types/pact'

interface AskScreenProps {
  pacts: SealedPact[]
  ledger: Record<string, LedgerEntry[]>
  replaced: Set<string>
  onOpenHisaab: (pact: SealedPact) => void
  onSample: () => void
}

interface Turn {
  q: string
  a: AskAnswer
}

/** "Ask Zubaan": spoken or typed questions about the agreements on this phone, answered from the records. */
export function AskScreen({ pacts, ledger, replaced, onOpenHisaab, onSample }: AskScreenProps) {
  const language = useLanguage()
  const { speechRate, hideAmounts } = usePrefs()
  const sentence = useSentence(language)
  const [text, setText] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [error, setError] = useState<string | null>(null)
  const listRef = useRef<HTMLOListElement>(null)

  useEffect(() => () => cancelSpeech(), [])

  const ask = (q: string) => {
    const question = q.trim()
    if (!question) return
    const raw = answerQuestion(question, pacts, ledger, language, new Date(), replaced)
    // On a shared phone with amounts hidden, answers neither show nor say rupee figures.
    const a = hideAmounts ? { ...raw, text: raw.text.replace(/₹[\d,]+/g, t('amountHidden', language)) } : raw
    setTurns((prev) => [{ q: question, a }, ...prev].slice(0, 12))
    setText('')
    void speak(a.text, { lang: synthesisLang(language), rate: speechRate })
  }

  const byVoice = async () => {
    setError(null)
    cancelSpeech()
    const result = await sentence.listen()
    if (result.error) setError(t('voiceUnavailable', language))
    else if (!result.text) setError(t('logNothingHeard', language))
    else ask(result.text)
  }

  const examples = t('askExamples', language).split('|')

  return (
    <div className="flex flex-col gap-5">
      <ScreenHeading>
        <Txt k="askTitle" />
      </ScreenHeading>
      <p className="text-lg">
        <Txt k="askHint" />
      </p>

      <Button size="lg" block onClick={() => (sentence.listening ? sentence.stop() : void byVoice())} icon={<Mic className="size-6" aria-hidden />}>
        {sentence.listening ? <Txt k="logListening" /> : <Txt k="askSpeak" />}
      </Button>
      {sentence.listening && (
        <p dir="auto" className="min-h-7 text-lg italic" aria-live="polite">
          {sentence.heard || '…'}
        </p>
      )}
      {error && (
        <p role="alert" className="font-bold text-rose-400">
          {error}
        </p>
      )}

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          ask(text)
        }}
      >
        <label htmlFor="ask-input" className="sr-only">
          <Txt k="askTitle" />
        </label>
        <input
          id="ask-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('askPlaceholder', language)}
          className="min-h-12 min-w-0 flex-1 rounded-md border-[3px] border-amber-400 bg-slate-950 px-3 text-base"
          dir="auto"
        />
        <Button type="submit" disabled={!text.trim()} aria-label={t('askTitle', language)} icon={<Send className="size-5" aria-hidden />} />
      </form>

      <ul className="flex flex-wrap gap-2" aria-label={t('askPlaceholder', language)}>
        {examples.map((ex) => (
          <li key={ex}>
            <button type="button" onClick={() => ask(ex)} className="min-h-11 rounded-full border-2 border-amber-400 px-4 text-base" dir="auto">
              {ex}
            </button>
          </li>
        ))}
      </ul>

      {pacts.length === 0 && (
        <Button variant="secondary" block onClick={onSample}>
          <Txt k="sampleTry" />
        </Button>
      )}

      <ol ref={listRef} className="flex flex-col gap-3" aria-live="polite">
        {turns.map((turn, i) => {
          const pact = turn.a.pactId ? pacts.find((p) => p.id === turn.a.pactId) : null
          return (
            <li key={`${turns.length - i}`} className="flex flex-col gap-2">
              <p className="self-end rounded-md bg-amber-200 px-3 py-2 text-base font-bold" dir="auto">
                {turn.q}
              </p>
              <div className="raised self-start rounded-md border-[3px] border-amber-400 bg-slate-900 p-3">
                <p className="text-lg" dir="auto">
                  {turn.a.text}
                </p>
                <p className="mt-1 text-sm">{t('askFrom', language, { source: t('askSourceRules', language) })}</p>
                {pact && (
                  <Button variant="ghost" className="mt-1 -ml-4" onClick={() => onOpenHisaab(pact)}>
                    <Txt k="askOpen" />
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
