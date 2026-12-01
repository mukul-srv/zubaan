import { Mic } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { usePrefs } from '../components/prefs'
import { ConfirmDialog, ScreenHeading, Steps, Txt } from '../components/ui'
import { useVoiceTurn, type TurnResult } from '../hooks/useVoiceTurn'
import { useSunnuState } from '../mascot/sunnuStore'
import { label } from '../i18n/labels'
import { LANGUAGE_INFO, languageInfo, synthesisLang } from '../i18n/languages'
import { LanguageContext, useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import type { EnrolledVoices } from '../machine/pactMachine'
import type { MicErrorKind } from '../services/audio/capture'
import { cancelSpeech, speak } from '../services/speech/synthesis'
import { deleteRecording } from '../services/storage/audioStore'
import { enrolmentsDistinct } from '../services/voice/signature'
import type { Language, Party, PartyEnrolment, RecordingConsent } from '../types/pact'

interface EnrollScreenProps {
  /** Agreement being changed, shown so people know the new one replaces it. */
  renewOfId?: string | null
  /** Where the voice and transcript go (speech service, cloud AI) — part of what people consent to. */
  privacyNotes?: string[]
  onEnrolled: (consent: RecordingConsent, voices: EnrolledVoices) => void
  onCancel: () => void
  onMicFailure: (kind: MicErrorKind) => void
}

type Feedback = { kind: 'refused' | 'nothing' | 'noYes' | 'sameVoice' | 'unclearVoice'; heard: string } | null

/**
 * Both parties agree to be recorded, each in their own voice and their own language; their phrases become the
 * voice enrolment, and the chosen languages are used for their later turns and their copy of the receipt.
 */
export function EnrollScreen({ renewOfId, privacyNotes = [], onEnrolled, onCancel, onMicFailure }: EnrollScreenProps) {
  const language = useLanguage()
  const { voicePrompts, speechRate, announce } = usePrefs()
  const turn = useVoiceTurn(language)
  // Depend on the stable callbacks, not the hook's object (a new one every render would cancel the prompt effect).
  const { listen, cancel: cancelTurn } = turn
  const [results, setResults] = useState<Partial<Record<Party, TurnResult>>>({})
  const [langs, setLangs] = useState<Record<Party, Language>>({ worker: language, employer: language })
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [ackNoVoiceCheck, setAckNoVoiceCheck] = useState(false)
  const [keepAudio, setKeepAudio] = useState(true)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const prompted = useRef<string | null>(null)
  // Zubaan introduces itself once before the first turn: the phone does the asking, not one of the two people.
  const introduced = useRef(false)
  const turnHeading = useRef<HTMLHeadingElement>(null)

  const current: Party | null = !results.worker ? 'worker' : !results.employer ? 'employer' : null
  // Sunnu leans toward whoever is being asked (no level here: the voice check keeps its own mic).
  useSunnuState(!current ? 'attend' : turn.listening ? (current === 'worker' ? 'ask-a' : 'ask-b') : 'attend')

  const listenFor = useCallback(
    async (party: Party, lang: Language) => {
      const result = await listen('enroll', party, lang)
      if (result.micError) {
        onMicFailure(result.micError)
        return
      }
      if (result.reply === 'yes' && result.audioAvailable && !result.signature) {
        // Audio was recorded but no usable voice came out of it: never enrol a voice we cannot check later.
        if (result.clipId) void deleteRecording(result.clipId)
        setFeedback({ kind: 'unclearVoice', heard: result.heard })
        return
      }
      if (result.reply === 'yes') {
        setFeedback((f) => (f?.kind === 'sameVoice' ? f : null))
        setResults((r) => ({ ...r, [party]: result }))
        announce(t('enrollDone', lang, { party: label(party, lang) }))
      } else {
        if (result.clipId) void deleteRecording(result.clipId)
        setFeedback((f) =>
          result.reply === 'no'
            ? { kind: 'refused', heard: result.heard }
            : f?.kind === 'sameVoice'
              ? f
              : { kind: result.heard.trim() ? 'noYes' : 'nothing', heard: result.heard },
        )
      }
    },
    [listen, announce, onMicFailure],
  )

  // Speak each party's prompt once in their language, then listen hands-free. Changing the language restarts the turn.
  useEffect(() => {
    if (!current) return
    const lang = langs[current]
    const key = `${current}:${lang}`
    if (prompted.current === key) return
    prompted.current = key
    cancelTurn()
    turnHeading.current?.focus()
    let cancelled = false
    void (async () => {
      if (voicePrompts && !introduced.current) {
        introduced.current = true
        await speak(t('enrollOpener', lang), { lang: synthesisLang(lang), rate: speechRate })
        if (cancelled) return
      }
      if (voicePrompts) await speak(t('enrollSpoken', lang, { party: label(current, lang) }), { lang: synthesisLang(lang), rate: speechRate })
      if (!cancelled) void listenFor(current, lang)
    })()
    return () => {
      cancelled = true
      cancelSpeech()
    }
  }, [current, langs, voicePrompts, speechRate, listenFor, cancelTurn])

  const worker = results.worker
  const employer = results.employer
  const bothDone = !!worker && !!employer
  const comparable = !!worker?.signature && !!employer?.signature
  const distinct = comparable ? enrolmentsDistinct(worker.signature!, employer.signature!).distinct : null

  // Same voice twice: one person cannot be both parties. Ask both to speak again; there is no way around it.
  useEffect(() => {
    if (!bothDone || distinct !== false) return
    setFeedback({ kind: 'sameVoice', heard: '' })
    for (const r of [worker, employer]) if (r?.clipId) void deleteRecording(r.clipId)
    prompted.current = null
    setResults({})
  }, [bothDone, distinct, worker, employer])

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
      { worker: toEnrolment(worker), employer: toEnrolment(employer), keepAudio, voicesDistinct: distinct, languages: langs },
      { worker: worker.signature, employer: employer.signature },
    )
  }

  const cancel = () => {
    turn.cancel()
    for (const r of [worker, employer]) if (r?.clipId) void deleteRecording(r.clipId)
    onCancel()
  }

  const audioMissing = (worker && !worker.audioAvailable) || (employer && !employer.audioAvailable)
  const turnLang = current ? langs[current] : language

  return (
    <div className="flex flex-col gap-6">
      <Steps current={1} />
      <ScreenHeading>
        <Txt k="enrollTitle" />
      </ScreenHeading>
      {renewOfId && (
        <p role="note" className="text-lg font-semibold">
          <Txt k="renewBanner" vars={{ id: renewOfId }} />
        </p>
      )}

      <ol className="flex flex-col gap-3">
        {(['worker', 'employer'] as const).map((p) => (
          <li key={p} className="text-lg" aria-current={current === p ? 'step' : undefined}>
            {results[p] ? (
              <>
                ✓ {t('enrollDone', language, { party: label(p, language) })}
                {results[p]?.name ? ` — ${results[p]?.name}` : ` — ${t('nameNotHeard', language)}`} · {languageInfo(langs[p]).native}
              </>
            ) : (
              <>
                {current === p ? '→ ' : ''}
                {t('enrollTurn', language, { party: label(p, language) })}
              </>
            )}
          </li>
        ))}
      </ol>

      {current && (
        // The party whose turn it is reads and hears everything below in their own language.
        <LanguageContext.Provider value={turnLang}>
          <section aria-labelledby="turn-heading" lang={languageInfo(turnLang).bcp47} className="flex flex-col gap-3">
            <h2 id="turn-heading" ref={turnHeading} tabIndex={-1} className="text-xl font-bold outline-none">
              <Txt k="enrollTurn" vars={{ party: label(current, turnLang) }} />
            </h2>
            <p className="rounded-xl border-2 border-slate-50 bg-amber-200 p-4 text-xl font-bold" dir="auto">
              <Txt k="enrollSay" />
            </p>
            <p role="status" className="text-lg">
              {turn.listening ? <Txt k="listeningForYou" /> : null} {turn.heard ? `${t('heard', turnLang)}: “${turn.heard}”` : ''}
            </p>
            {!turn.listening && (
              <Button size="lg" block onClick={() => void listenFor(current, turnLang)} icon={<Mic className="size-6" aria-hidden />}>
                <Txt k={feedback ? 'tryAgain' : 'startListeningYes'} />
              </Button>
            )}
            {feedback && !(bothDone && distinct !== false) && (
              <p role="alert" className="rounded-xl border-2 border-rose-400 bg-rose-950 p-3 text-lg font-bold">
                {feedback.kind === 'refused' && <Txt k="enrollRefused" />}
                {feedback.kind === 'nothing' && <Txt k="heardNothing" />}
                {feedback.kind === 'noYes' && <Txt k="heardNoYes" vars={{ heard: feedback.heard }} />}
                {feedback.kind === 'sameVoice' && <Txt k="sameVoice" />}
                {feedback.kind === 'unclearVoice' && <Txt k="voiceTooShort" />}
              </p>
            )}
            <label className="flex flex-col gap-1 text-base font-semibold">
              <Txt k="partyLanguage" vars={{ party: label(current, turnLang) }} />
              <select
                value={turnLang}
                onChange={(e) => setLangs((l) => ({ ...l, [current]: e.target.value as Language }))}
                className="min-h-12 rounded-xl border-2 border-slate-50 bg-slate-950 px-3 text-lg"
              >
                {LANGUAGE_INFO.map((info) => (
                  <option key={info.id} value={info.id} lang={info.bcp47}>
                    {info.native === info.english ? info.native : `${info.native} (${info.english})`}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-lg">
              <Txt k="enrollIntro" />
            </p>
            {privacyNotes.map((note) => (
              <p key={note} className="text-base">
                {note}
              </p>
            ))}
          </section>
        </LanguageContext.Provider>
      )}

      {bothDone && distinct !== false && (
        <section className="flex flex-col gap-4">
          {audioMissing && (
            <div role="alert" className="flex flex-col gap-2">
              <p className="text-lg font-semibold">
                <Txt k="voiceCheckOff" />
              </p>
              <label className="flex min-h-12 items-center gap-3 text-lg">
                <input type="checkbox" checked={ackNoVoiceCheck} onChange={(e) => setAckNoVoiceCheck(e.target.checked)} className="size-6" />
                <Txt k="voiceCheckOffAck" />
              </label>
            </div>
          )}
          <label className="flex min-h-12 items-center gap-3 text-lg">
            <input type="checkbox" checked={keepAudio} onChange={(e) => setKeepAudio(e.target.checked)} className="size-6" />
            <Txt k="keepAudio" />
          </label>
          <Button size="lg" block disabled={!!audioMissing && !ackNoVoiceCheck} onClick={finish}>
            <Txt k="startRecording" />
          </Button>
        </section>
      )}

      <Button variant="ghost" block onClick={() => (worker || employer ? setConfirmCancel(true) : cancel())}>
        <Txt k="cancel" />
      </Button>

      {confirmCancel && (
        <ConfirmDialog
          title={t('discardTitle', language)}
          body={t('discardBody', language)}
          confirmLabel={t('discardYes', language)}
          cancelLabel={t('discardNo', language)}
          onConfirm={cancel}
          onCancel={() => setConfirmCancel(false)}
        />
      )}
    </div>
  )
}
