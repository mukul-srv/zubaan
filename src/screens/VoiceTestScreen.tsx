import { Mic } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../components/Button'
import { usePrefs } from '../components/prefs'
import { ScreenHeading, Txt } from '../components/ui'
import { useVoiceTurn, type TurnResult } from '../hooks/useVoiceTurn'
import { useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import { deleteRecording } from '../services/storage/audioStore'
import { decideTurn, enrolmentsDistinct, MATCH_MARGIN, MATCH_MIN, SAME_PERSON_MAX, type VoiceSignature } from '../services/voice/signature'
import { loadTrials, saveTrials, trialsToCsv, type VoiceTrial } from '../services/voice/trials'

const fmt = (n: number | null) => (n === null ? '—' : n.toFixed(2))

/**
 * Field-test tool for calibrating voice matching with real people on real phones. Two people enrol, then take
 * turns saying yes; the tester notes who really spoke (including deliberate "wrong person" attempts) so false
 * accepts and false rejects can be measured from the exported CSV (see docs/ux/FIELD_TEST_PROTOCOL.md).
 */
export function VoiceTestScreen({ onHome }: { onHome: () => void }) {
  const language = useLanguage()
  const { announce } = usePrefs()
  const turn = useVoiceTurn(language)
  const [voices, setVoices] = useState<{ 1: VoiceSignature | null; 2: VoiceSignature | null }>({ 1: null, 2: null })
  const [trials, setTrials] = useState<VoiceTrial[]>(loadTrials)
  const [pair, setPair] = useState(() => Math.max(0, ...loadTrials().map((r) => r.pair)) + 1)
  const [speaker, setSpeaker] = useState<1 | 2>(1)
  const [last, setLast] = useState<VoiceTrial | null>(null)
  const [noAudio, setNoAudio] = useState(false)

  const person = (n: 1 | 2) => t('vtPerson', language, { n })
  const clean = (r: TurnResult) => r.clipId && void deleteRecording(r.clipId)

  const enrol = async (n: 1 | 2) => {
    const result = await turn.listen('enroll', n === 1 ? 'worker' : 'employer')
    clean(result)
    if (!result.audioAvailable) setNoAudio(true)
    if (result.signature) setVoices((v) => ({ ...v, [n]: result.signature }))
  }

  const attempt = async (turnOf: 1 | 2) => {
    const own = voices[turnOf]
    const other = voices[turnOf === 1 ? 2 : 1]
    if (!own || !other) return
    const result = await turn.listen('consent', turnOf === 1 ? 'worker' : 'employer')
    clean(result)
    const decision = decideTurn(result.signature, own, other)
    const trial: VoiceTrial = {
      at: new Date().toISOString(),
      pair,
      turn: turnOf,
      speaker,
      own: decision.own,
      other: decision.other,
      verdict: decision.status,
      enrolSimilarity: enrolmentsDistinct(own, other).similarity,
      thresholds: `min=${MATCH_MIN};margin=${MATCH_MARGIN};same=${SAME_PERSON_MAX}`,
      device: navigator.userAgent,
    }
    const next = [...trials, trial]
    setTrials(next)
    saveTrials(next)
    setLast(trial)
    announce(t('vtResult', language, { who: person(turnOf), verdict: t(decision.status === 'match' ? 'vtMatch' : decision.status === 'mismatch' ? 'vtMismatch' : 'vtShort', language), own: fmt(decision.own), other: fmt(decision.other) }))
  }

  const exportCsv = () => {
    const url = URL.createObjectURL(new Blob([trialsToCsv(trials)], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `zubaan-voicetest-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
  }

  const ready = !!voices[1] && !!voices[2]

  return (
    <div className="flex flex-col gap-5">
      <ScreenHeading>
        <Txt k="vtTitle" />
      </ScreenHeading>
      <p className="text-lg">
        <Txt k="vtIntro" />
      </p>
      {noAudio && (
        <p role="alert" className="text-lg font-semibold">
          <Txt k="vtNoAudio" />
        </p>
      )}

      <section aria-labelledby="vt-enrol" className="flex flex-col gap-2">
        <h2 id="vt-enrol" className="text-xl font-bold">
          1. <Txt k="enrollTitle" />
        </h2>
        {([1, 2] as const).map((n) => (
          <Button key={n} block variant={voices[n] ? 'secondary' : 'primary'} disabled={turn.listening} onClick={() => void enrol(n)} icon={<Mic className="size-5" aria-hidden />}>
            {voices[n] ? '✓ ' : ''}
            {t('vtEnrol', language, { who: person(n) })}
          </Button>
        ))}
        {ready && <p className="text-base">{t('vtSame', language, { s: fmt(enrolmentsDistinct(voices[1]!, voices[2]!).similarity) })}</p>}
      </section>

      {ready && (
        <section aria-labelledby="vt-try" className="flex flex-col gap-3">
          <h2 id="vt-try" className="text-xl font-bold">
            2. <Txt k="agreeTitle" />
          </h2>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-base font-semibold">{t('heard', language)}: ?</legend>
            {([1, 2] as const).map((n) => (
              <label key={n} className="flex min-h-12 items-center gap-3 text-lg">
                <input type="radio" name="speaker" checked={speaker === n} onChange={() => setSpeaker(n)} className="size-6" />
                {person(n)}
              </label>
            ))}
          </fieldset>
          {([1, 2] as const).map((n) => (
            <Button key={n} size="lg" block disabled={turn.listening} onClick={() => void attempt(n)}>
              {t('vtTry', language, { who: person(n) })}
            </Button>
          ))}
          <p role="status" className="text-lg">
            {turn.listening ? <Txt k="listeningForYou" /> : null} {turn.heard ? `“${turn.heard}”` : ''}
          </p>
          {last && (
            <p className="text-lg font-semibold">
              {t('vtResult', language, {
                who: person(last.turn),
                verdict: t(last.verdict === 'match' ? 'vtMatch' : last.verdict === 'mismatch' ? 'vtMismatch' : 'vtShort', language),
                own: fmt(last.own),
                other: fmt(last.other),
              })}
            </p>
          )}
        </section>
      )}

      <section className="flex flex-col gap-2">
        <p className="text-base">{t('vtCount', language, { n: trials.length })}</p>
        <Button block variant="secondary" disabled={trials.length === 0} onClick={exportCsv}>
          <Txt k="vtExport" />
        </Button>
        <Button
          block
          variant="secondary"
          onClick={() => {
            setVoices({ 1: null, 2: null })
            setLast(null)
            setPair((p) => p + 1)
          }}
        >
          <Txt k="vtRestart" />
        </Button>
        <Button
          block
          variant="danger"
          disabled={trials.length === 0}
          onClick={() => {
            setTrials([])
            saveTrials([])
          }}
        >
          <Txt k="vtClear" />
        </Button>
      </section>

      <Button variant="ghost" block onClick={onHome}>
        <Txt k="home" />
      </Button>
    </div>
  )
}
