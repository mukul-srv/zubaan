import { Mic } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { usePrefs } from '../components/prefs'
import { TermIcon } from '../components/TermIcon'
import { ConfirmDialog, ScreenHeading, SpeakButton, Steps, Txt } from '../components/ui'
import { useVoiceTurn } from '../hooks/useVoiceTurn'
import { useSunnuState } from '../mascot/sunnuStore'
import { buildReadback, fieldLabel, formatRate, formatTimestamp } from '../i18n/format'
import { label } from '../i18n/labels'
import { languageInfo, synthesisLang } from '../i18n/languages'
import { LanguageContext, useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import { nextParty, type ReviewData } from '../machine/pactMachine'
import type { MicErrorKind } from '../services/audio/capture'
import { cancelSpeech, speak } from '../services/speech/synthesis'
import { deleteRecording } from '../services/storage/audioStore'
import { decideTurn } from '../services/voice/signature'
import type { ConsentRecord, ConsentState, HistoryEntry, Language, Party, VoiceEvidence } from '../types/pact'

interface AgreeScreenProps {
  review: ReviewData
  consent: ConsentState
  onConsent: (party: Party, record: ConsentRecord) => void
  onRevoke: (party: Party) => void
  onBackToCheck: () => void
  onDiscard: () => void
  onMicFailure: (kind: MicErrorKind) => void
  onLog: (entry: HistoryEntry) => void
}

type Problem = { kind: 'mismatch' | 'tooShort' | 'nothing' | 'noYes' | 'refused'; party: Party; heard: string } | null

const other = (party: Party): Party => (party === 'worker' ? 'employer' : 'worker')

/** Step 2b: each party, in turn and in their own language, says yes in their own voice. Only a matching voice counts. */
export function AgreeScreen({ review, consent, onConsent, onRevoke, onBackToCheck, onDiscard, onMicFailure, onLog }: AgreeScreenProps) {
  const language = useLanguage()
  const { voicePrompts, speechRate, announce } = usePrefs()
  const turn = useVoiceTurn(language)
  // Depend on the stable callbacks, not the hook's object (a new one every render would cancel the prompt effect).
  const { listen } = turn
  const [problem, setProblem] = useState<Problem>(null)
  /** Voice matched but the words were unclear: the party may confirm their yes with a button. */
  const [pendingConfirm, setPendingConfirm] = useState<{ party: Party; evidence: VoiceEvidence } | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const prompted = useRef<string | null>(null)
  const consentRef = useRef(consent)
  useEffect(() => {
    consentRef.current = consent
  })
  const problemRef = useRef<HTMLParagraphElement>(null)
  const turnHeading = useRef<HTMLHeadingElement>(null)
  const practice = review.source === 'demo'
  const party = nextParty(consent)
  const { draft, voices } = review
  const langOf = useCallback((p: Party): Language => review.recordingConsent?.languages?.[p] ?? language, [review.recordingConsent, language])

  const nameOf = (p: Party, lang: Language = language) => (p === 'worker' ? draft.worker_name : draft.employer_name) ?? label(p, lang)

  const listenFor = useCallback(
    async (p: Party) => {
      setProblem(null)
      setPendingConfirm(null)
      const lang = langOf(p)
      const result = await listen('consent', p, lang)
      if (result.micError) {
        onMicFailure(result.micError)
        return
      }
      const own = voices[p]
      const theirs = voices[other(p)]
      const now = new Date().toISOString()
      if (result.reply === 'no') {
        if (result.clipId) void deleteRecording(result.clipId)
        setProblem({ kind: 'refused', party: p, heard: result.heard })
        onLog({ kind: 'refused', party: p, at: now })
        announce(t('refused', lang, { party: label(p, lang) }), { speak: true })
        return
      }
      if (!result.heard.trim() && result.reply === null) {
        // Silence: say so plainly (and out loud), before any voice comparison of an empty clip.
        if (result.clipId) void deleteRecording(result.clipId)
        setProblem({ kind: 'nothing', party: p, heard: '' })
        announce(t('heardNothing', lang), { speak: true })
        return
      }
      if (!!own !== !!theirs) {
        // One enrolled voice missing (e.g. an old saved draft): refuse rather than skip the check.
        if (result.clipId) void deleteRecording(result.clipId)
        setProblem({ kind: 'tooShort', party: p, heard: result.heard })
        return
      }
      const decision = own && theirs ? decideTurn(result.signature, own, theirs) : null
      if (decision && decision.status === 'mismatch') {
        if (result.clipId) void deleteRecording(result.clipId)
        setProblem({ kind: 'mismatch', party: p, heard: result.heard })
        onLog({ kind: 'mismatch', party: p, at: now })
        announce(t('voiceMismatch', lang, { party: label(p, lang) }), { speak: true })
        return
      }
      const evidence: VoiceEvidence = decision
        ? { clipId: result.clipId, clipDigest: result.clipDigest, heard: result.heard, match: 'match', score: decision.own, otherScore: decision.other }
        : // No enrolled voices on this device: the spoken yes is recorded, unmatched.
          { clipId: result.clipId, clipDigest: result.clipDigest, heard: result.heard, match: 'unavailable', score: null, otherScore: null }
      if (result.reply === 'yes' && (!decision || decision.status === 'match')) {
        // The second yes moves straight to sealing: let its acknowledgement be heard out.
        if (consentRef.current[other(p)]) bothAgreed.current = true
        onConsent(p, { method: 'voice', at: now, voice: evidence })
        announce(t('agreedBy', lang, { party: label(p, lang) }), { speak: true })
        return
      }
      if (decision?.status === 'match' && result.heard.trim()) {
        // Their own voice, words misheard (accent, hearing loss): keep the clip as proof and let them confirm.
        setPendingConfirm({ party: p, evidence: { ...evidence, tapConfirmed: true } })
        announce(t('confirmHeardYes', lang, { party: label(p, lang), heard: result.heard }), { speak: true })
        return
      }
      if (result.clipId) void deleteRecording(result.clipId)
      const kind = decision?.status === 'too-short' ? 'tooShort' : result.heard.trim() ? 'noYes' : 'nothing'
      setProblem({ kind, party: p, heard: result.heard })
      announce(kind === 'tooShort' ? t('voiceTooShort', lang) : kind === 'noYes' ? t('heardNoYes', lang, { heard: result.heard }) : t('heardNothing', lang), { speak: true })
    },
    [listen, voices, onConsent, announce, onMicFailure, onLog, langOf],
  )

  // Prompt the current party by name, in their language (with the hand-over before the employer), then listen.
  useEffect(() => {
    if (!party) return
    turnHeading.current?.focus()
    if (practice) return
    const key = `${party}:${consent.worker?.at ?? ''}`
    if (prompted.current === key) return
    prompted.current = key
    // Re-renders re-run this effect; only a new turn (a new key) or leaving the screen may stop the prompt.
    const cancelled = () => prompted.current !== key
    const lang = langOf(party)
    void (async () => {
      if (voicePrompts) {
        const voice = synthesisLang(lang)
        if (party === 'employer') await speak(t('handOver', lang, { party: label('employer', lang) }), { lang: voice, rate: speechRate })
        if (cancelled()) return
        // Each person hears the terms, as they stand now (after any hand edits), in their own language before saying yes.
        await speak(buildReadback(draft, lang, { names: true, question: false }), { lang: voice, rate: speechRate })
        if (cancelled()) return
        await speak(t('agreeSpoken', lang, { name: nameOf(party, lang) }), { lang: voice, rate: speechRate })
      }
      if (!cancelled()) void listenFor(party)
    })()
    // nameOf depends on draft only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [party, practice, consent.worker?.at, voicePrompts, speechRate, listenFor, langOf])

  // Leaving the screen stops its prompts, except when both said yes: then "Malik ne haan kaha" is heard out.
  const bothAgreed = useRef(false)
  useEffect(
    () => () => {
      prompted.current = null
      if (!bothAgreed.current) cancelSpeech()
    },
    [],
  )

  // A refusal or a problem must be seen, not left below the fold.
  useEffect(() => {
    if (problem) problemRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [problem])

  const done = (['worker', 'employer'] as const).filter((p) => consent[p]).length
  // Sunnu leans toward whoever's turn it is, and frowns when a yes did not count.
  useSunnuState(problem ? 'concern' : party === 'worker' ? 'ask-a' : party === 'employer' ? 'ask-b' : 'attend')
  const turnLang = party ? langOf(party) : language

  return (
    <div className="flex flex-col gap-5">
      <Steps current={2} />
      <ScreenHeading>
        <Txt k="agreeTitle" />
      </ScreenHeading>
      {practice && (
        <p className="text-base font-semibold">
          <Txt k="practiceBanner" />
        </p>
      )}

      <p role="status" className="text-lg font-bold">
        {t('progress', language, { n: done })}
      </p>

      <ol className="flex flex-col gap-3">
        {(['worker', 'employer'] as const).map((p) => {
          const record = consent[p]
          return (
            <li key={p} className={`flex flex-col gap-1 rounded-xl border-2 bg-slate-950 p-3 ${record ? 'border-emerald-700' : 'border-slate-50'}`}>
              {record ? (
                <>
                  <span className="text-lg font-extrabold text-emerald-700">
                    {t('agreedBy', language, { party: `${label(p, language)} (${nameOf(p)})` })} · {formatTimestamp(record.at, language).split(', ').pop()}
                  </span>
                  <span className="text-base">
                    {record.voice?.tapConfirmed ? (
                      <Txt k="byVoiceTapConfirmed" />
                    ) : record.voice?.match === 'match' ? (
                      <Txt k="byVoiceMatched" />
                    ) : record.method === 'voice' ? (
                      <Txt k="byVoiceUnchecked" />
                    ) : null}
                  </span>
                  <Button variant="ghost" onClick={() => onRevoke(p)}>
                    <Txt k="takeBack" />
                  </Button>
                </>
              ) : (
                <span className="text-lg">{t(party === p ? 'agreeTurn' : 'waitingFor', language, { party: `${label(p, language)} (${nameOf(p)})` })}</span>
              )}
            </li>
          )
        })}
      </ol>

      {party && (
        // The party whose turn it is reads and hears everything below in their own language.
        <LanguageContext.Provider value={turnLang}>
          <section aria-labelledby="turn-heading" lang={languageInfo(turnLang).bcp47} className="flex flex-col gap-4">
            <h2 id="turn-heading" ref={turnHeading} tabIndex={-1} className="text-xl font-bold outline-none">
              {party === 'employer' ? (
                <Txt k="handOver" vars={{ party: label('employer', turnLang) }} />
              ) : (
                <Txt k="agreeTurn" vars={{ party: `${label('worker', turnLang)} (${nameOf('worker', turnLang)})` }} />
              )}
            </h2>

            <dl className="grid grid-cols-1 gap-1 text-lg">
              {(
                [
                  ['trade', draft.trade],
                  ['rate_amount', formatRate(draft.rate_amount, draft.rate_unit, turnLang)],
                  ['duration', draft.duration],
                  ['settlement_day', draft.settlement_day ?? t('settlementLaterValue', turnLang)],
                  ...(draft.perks.length ? [['perks', draft.perks.join(', ')] as const] : []),
                ] as const
              ).map(([field, value]) => (
                <div key={field} className="flex flex-wrap items-center gap-2">
                  <TermIcon field={field} trade={draft.trade} />
                  <dt className="inline font-semibold text-slate-400">{fieldLabel(field, turnLang)}: </dt>
                  <dd className="inline min-w-0 font-extrabold">{value}</dd>
                </div>
              ))}
            </dl>
            <SpeakButton text={buildReadback(draft, turnLang, { names: true })} label="hearAgain" />

            {practice ? (
              <Button size="lg" block onClick={() => onConsent(party, { method: 'tap', at: new Date().toISOString() })}>
                <Txt k="practiceYes" vars={{ party: label(party, turnLang) }} />
              </Button>
            ) : pendingConfirm?.party === party ? (
              <div role="alert" className="flex flex-col gap-3">
                <p className="text-lg font-semibold">
                  <Txt k="confirmHeardYes" vars={{ party: label(party, turnLang), heard: pendingConfirm.evidence.heard }} />
                </p>
                <Button
                  size="lg"
                  block
                  onClick={() => {
                    if (consent[party === 'worker' ? 'employer' : 'worker']) bothAgreed.current = true
                    onConsent(party, { method: 'voice', at: new Date().toISOString(), voice: pendingConfirm.evidence })
                    setPendingConfirm(null)
                  }}
                >
                  <Txt k="confirmHeardYesButton" />
                </Button>
                <Button block variant="secondary" onClick={() => void listenFor(party)} icon={<Mic className="size-5" aria-hidden />}>
                  <Txt k="tryAgain" />
                </Button>
              </div>
            ) : (
              <>
              {problem && (
                <p ref={problemRef} role="alert" className="scroll-mt-24 rounded-xl border-2 border-rose-400 bg-rose-950 p-3 text-lg font-bold">
                  {problem.kind === 'mismatch' && <Txt k="voiceMismatch" vars={{ party: label(problem.party, turnLang) }} />}
                  {problem.kind === 'tooShort' && <Txt k="voiceTooShort" />}
                  {problem.kind === 'nothing' && <Txt k="heardNothing" />}
                  {problem.kind === 'noYes' && <Txt k="heardNoYes" vars={{ heard: problem.heard }} />}
                  {problem.kind === 'refused' && <Txt k="refused" vars={{ party: label(problem.party, turnLang) }} />}
                </p>
              )}
                <p className="text-lg">
                  <Txt k="agreeSay" />
                </p>
                <p role="status" className="text-lg">
                  {turn.listening ? <Txt k="listeningForYou" /> : null} {turn.heard ? `${t('heard', turnLang)}: “${turn.heard}”` : ''}
                </p>
                {!turn.listening && (
                  <Button size="lg" block onClick={() => void listenFor(party)} icon={<Mic className="size-6" aria-hidden />}>
                    <Txt k={problem ? 'tryAgain' : 'startListeningYes'} />
                  </Button>
                )}
              </>
            )}

          </section>
        </LanguageContext.Provider>
      )}

      <div className="flex flex-col gap-2">
        <Button variant="secondary" block onClick={onBackToCheck}>
          <Txt k="changeTerms" />
        </Button>
        <Button variant="ghost" block onClick={() => setConfirmDiscard(true)}>
          <Txt k="discard" />
        </Button>
      </div>

      {confirmDiscard && (
        <ConfirmDialog
          title={t('discardTitle', language)}
          body={t('discardBody', language)}
          confirmLabel={t('discardYes', language)}
          cancelLabel={t('discardNo', language)}
          onConfirm={onDiscard}
          onCancel={() => setConfirmDiscard(false)}
        />
      )}
    </div>
  )
}
