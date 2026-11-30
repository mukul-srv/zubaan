import { Mic } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Bi } from '../components/Bi'
import { Button } from '../components/Button'
import { ScreenHeading, Steps, Txt } from '../components/ui'
import { usePrefs } from '../components/prefs'
import type { MicErrorKind } from '../services/audio/capture'
import { useVoiceTurn, type TurnResult } from '../hooks/useVoiceTurn'
import { bilingual, label } from '../i18n/labels'
import { synthesisLang } from '../i18n/languages'
import { useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import type { EnrolledVoices } from '../machine/pactMachine'
import { cancelSpeech, speak } from '../services/speech/synthesis'
import { deleteRecording } from '../services/storage/audioStore'
import { enrolmentsDistinct } from '../services/voice/signature'
import type { Party, PartyEnrolment, RecordingConsent } from '../types/pact'

interface EnrollScreenProps {
  onEnrolled: (consent: RecordingConsent, voices: EnrolledVoices) => void
  onCancel: () => void
  onMicFailure: (kind: MicErrorKind) => void
}

type Feedback = 'refused' | 'unclear' | 'sameVoice' | null

const MAX_SAME_VOICE_RETRIES = 2

/** Both parties agree to be recorded, each in their own voice; their phrases become the voice enrolment. */
export function EnrollScreen({ onEnrolled, onCancel, onMicFailure }: EnrollScreenProps) {
  const language = useLanguage()
  const { voicePrompts, speechRate, announce } = usePrefs()
  const turn = useVoiceTurn(language)
  const [results, setResults] = useState<Partial<Record<Party, TurnResult>>>({})
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [sameVoiceTries, setSameVoiceTries] = useState(0)
  const [keepAudio, setKeepAudio] = useState(true)
  const prompted = useRef<Party | null>(null)

  const current: Party | null = !results.worker ? 'worker' : !results.employer ? 'employer' : null
  const partyName = (party: Party) => label(party, language)

  const listenFor = useCallback(
    async (party: Party) => {
      const result = await turn.listen('enroll', party)
      if (result.micError) {
        onMicFailure(result.micError)
        return
      }
      if (result.reply === 'yes') {
        setFeedback((f) => (f === 'sameVoice' ? f : null))
        setResults((r) => ({ ...r, [party]: result }))
        announce(t('enrollDone', language, { party: label(party, language) }))
      } else {
        if (result.clipId) void deleteRecording(result.clipId)
        setFeedback((f) => (result.reply === 'no' ? 'refused' : f === 'sameVoice' ? f : 'unclear'))
      }
    },
    [turn, announce, language, onMicFailure],
  )

  // Speak each party's prompt once, then listen hands-free.
  useEffect(() => {
    if (!current || prompted.current === current) return
    prompted.current = current
    let cancelled = false
    void (async () => {
      if (voicePrompts) await speak(t('enrollSpoken', language, { party: label(current, language) }), { lang: synthesisLang(language), rate: speechRate })
      if (!cancelled) void listenFor(current)
    })()
    return () => {
      cancelled = true
      cancelSpeech()
    }
  }, [current, voicePrompts, language, speechRate, listenFor])

  const worker = results.worker
  const employer = results.employer
  const bothDone = !!worker && !!employer
  const comparable = !!worker?.signature && !!employer?.signature
  const distinct = comparable ? enrolmentsDistinct(worker.signature!, employer.signature!).distinct : null

  // Same voice twice: ask both to speak again (a few times), then allow continuing with the doubt recorded.
  useEffect(() => {
    if (!bothDone || distinct !== false || sameVoiceTries >= MAX_SAME_VOICE_RETRIES) return
    setSameVoiceTries((n) => n + 1)
    setFeedback('sameVoice')
    for (const r of [worker, employer]) if (r?.clipId) void deleteRecording(r.clipId)
    prompted.current = null
    setResults({})
  }, [bothDone, distinct, sameVoiceTries, worker, employer])

  const toEnrolment = (r: TurnResult): PartyEnrolment => ({
    name: r.name,
    heard: r.heard,
    at: new Date().toISOString(),
    clipId: r.clipId,
    clipDigest: r.clipDigest,
  })

  const finish = () => {
    if (!worker || !employer) return
    turn.cancel()
    onEnrolled(
      { worker: toEnrolment(worker), employer: toEnrolment(employer), keepAudio, voicesDistinct: distinct },
      { worker: worker.signature, employer: employer.signature },
    )
  }

  const cancel = () => {
    turn.cancel()
    for (const r of [worker, employer]) if (r?.clipId) void deleteRecording(r.clipId)
    onCancel()
  }

  const audioMissing = (worker && !worker.audioAvailable) || (employer && !employer.audioAvailable)
  const party = current ? bilingual(current, language) : null

  return (
    <div className="flex flex-col gap-6">
      <Steps current={1} />
      <ScreenHeading>
        <Txt k="enrollTitle" />
      </ScreenHeading>
      <p className="text-lg">
        <Txt k="enrollIntro" />
      </p>

      <ol className="flex flex-col gap-3">
        {(['worker', 'employer'] as const).map((p) => (
          <li key={p} className="text-lg" aria-current={current === p ? 'step' : undefined}>
            {results[p] ? (
              <>
                ✓ {t('enrollDone', language, { party: partyName(p) })}
                {results[p]?.name ? ` — ${results[p]?.name}` : ''}
              </>
            ) : (
              <>
                {current === p ? '→ ' : ''}
                {t('enrollTurn', language, { party: partyName(p) })}
              </>
            )}
          </li>
        ))}
      </ol>

      {current && party && (
        <section aria-labelledby="turn-heading" className="flex flex-col gap-3">
          <h2 id="turn-heading" className="text-xl font-bold">
            <Bi k={current} />
          </h2>
          <p className="text-lg">
            <Txt k="enrollSay" />
          </p>
          <p role="status" className="text-lg">
            {turn.listening ? <Txt k="listeningForYou" /> : null} {turn.heard ? `${t('heard', language)}: “${turn.heard}”` : ''}
          </p>
          {!turn.listening && (
            <Button size="lg" block onClick={() => void listenFor(current)} icon={<Mic className="size-6" aria-hidden />}>
              <Txt k={feedback ? 'tryAgain' : 'startListeningYes'} />
            </Button>
          )}
        </section>
      )}

      {feedback && (
        <p role="alert" className="text-lg font-semibold">
          {feedback === 'refused' && <Txt k="enrollRefused" />}
          {feedback === 'unclear' && <Txt k="tryAgain" />}
          {feedback === 'sameVoice' && <Txt k="sameVoice" />}
        </p>
      )}

      {bothDone && (distinct !== false || sameVoiceTries >= MAX_SAME_VOICE_RETRIES) && (
        <section className="flex flex-col gap-4">
          {audioMissing && (
            <p className="text-base">
              <Txt k="voiceNoMatchCheck" />
            </p>
          )}
          {distinct === false && (
            <p role="alert" className="text-base">
              <Txt k="sameVoice" />
            </p>
          )}
          <label className="flex min-h-12 items-center gap-3 text-lg">
            <input type="checkbox" checked={keepAudio} onChange={(e) => setKeepAudio(e.target.checked)} className="size-6" />
            <Txt k="keepAudio" />
          </label>
          <Button size="lg" block onClick={finish}>
            <Txt k="startRecording" />
          </Button>
        </section>
      )}

      <Button variant="ghost" block onClick={cancel}>
        <Txt k="cancel" />
      </Button>
    </div>
  )
}
