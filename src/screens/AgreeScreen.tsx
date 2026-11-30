import { Mic } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { ConfirmDialog, ScreenHeading, SpeakButton, Steps, Txt } from '../components/ui'
import { usePrefs } from '../components/prefs'
import type { MicErrorKind } from '../services/audio/capture'
import { TermIcon } from '../components/TermIcon'
import { useVoiceTurn } from '../hooks/useVoiceTurn'
import { buildReadback, fieldLabel, formatRate, formatTimestamp } from '../i18n/format'
import { label } from '../i18n/labels'
import { synthesisLang } from '../i18n/languages'
import { useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import { nextParty, type ReviewData } from '../machine/pactMachine'
import { cancelSpeech, speak } from '../services/speech/synthesis'
import { deleteRecording } from '../services/storage/audioStore'
import { decideTurn } from '../services/voice/signature'
import type { ConsentRecord, ConsentState, Party, VoiceEvidence } from '../types/pact'

interface AgreeScreenProps {
  review: ReviewData
  consent: ConsentState
  onConsent: (party: Party, record: ConsentRecord) => void
  onRevoke: (party: Party) => void
  onBackToCheck: () => void
  onDiscard: () => void
  onMicFailure: (kind: MicErrorKind) => void
}

type Problem = { kind: 'mismatch' | 'tooShort' | 'unclear' | 'refused'; party: Party } | null

const other = (party: Party): Party => (party === 'worker' ? 'employer' : 'worker')

/** Step 2b: each party, in turn, says yes in their own voice. Only a matching voice counts. */
export function AgreeScreen({ review, consent, onConsent, onRevoke, onBackToCheck, onDiscard, onMicFailure }: AgreeScreenProps) {
  const language = useLanguage()
  const { voicePrompts, speechRate, announce } = usePrefs()
  const turn = useVoiceTurn(language)
  const [problem, setProblem] = useState<Problem>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const prompted = useRef<string | null>(null)
  const practice = review.source === 'demo'
  const party = nextParty(consent)
  const { draft, voices } = review

  const nameOf = (p: Party) => (p === 'worker' ? draft.worker_name : draft.employer_name) ?? label(p, language)

  const listenFor = useCallback(
    async (p: Party) => {
      setProblem(null)
      const result = await turn.listen('consent', p)
      if (result.micError) {
        onMicFailure(result.micError)
        return
      }
      if (result.reply !== 'yes') {
        if (result.clipId) void deleteRecording(result.clipId)
        setProblem({ kind: result.reply === 'no' ? 'refused' : 'unclear', party: p })
        if (result.reply === 'no') announce(t('refused', language, { party: label(p, language) }), { speak: true })
        return
      }
      const own = voices[p]
      const theirs = voices[other(p)]
      let evidence: VoiceEvidence
      if (own && theirs) {
        const decision = decideTurn(result.signature, own, theirs)
        if (decision.status !== 'match') {
          if (result.clipId) void deleteRecording(result.clipId)
          const kind = decision.status === 'mismatch' ? 'mismatch' : 'tooShort'
          setProblem({ kind, party: p })
          announce(t(kind === 'mismatch' ? 'voiceMismatch' : 'voiceTooShort', language, { party: label(p, language) }), { speak: true })
          return
        }
        evidence = { clipId: result.clipId, clipDigest: result.clipDigest, heard: result.heard, match: 'match', score: decision.own, otherScore: decision.other }
      } else {
        // No enrolled voices on this device (native recogniser holds the microphone): the spoken yes is recorded, unmatched.
        evidence = { clipId: result.clipId, clipDigest: result.clipDigest, heard: result.heard, match: 'unavailable', score: null, otherScore: null }
      }
      onConsent(p, { method: 'voice', at: new Date().toISOString(), voice: evidence })
      announce(t('agreedBy', language, { party: label(p, language) }), { speak: true })
    },
    [turn, voices, onConsent, announce, language, onMicFailure],
  )

  // Prompt the current party by name (and the hand-over before the employer), then listen hands-free.
  useEffect(() => {
    if (!party || practice) return
    const key = `${party}:${consent.worker?.at ?? ''}`
    if (prompted.current === key) return
    prompted.current = key
    let cancelled = false
    void (async () => {
      if (voicePrompts) {
        const lang = synthesisLang(language)
        if (party === 'employer') await speak(t('handOver', language, { party: label('employer', language) }), { lang, rate: speechRate })
        if (cancelled) return
        await speak(t('agreeSpoken', language, { name: nameOf(party) }), { lang, rate: speechRate })
      }
      if (!cancelled) void listenFor(party)
    })()
    return () => {
      cancelled = true
      cancelSpeech()
    }
    // nameOf depends on draft only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [party, practice, consent.worker?.at, voicePrompts, language, speechRate, listenFor])

  const done = (['worker', 'employer'] as const).filter((p) => consent[p]).length
  const summary = buildReadback(draft, language)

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

      <section aria-labelledby="summary-heading" className="flex flex-col gap-2">
        <h2 id="summary-heading" className="text-lg font-bold">
          <Txt k="termsHeading" />
        </h2>
        <dl className="grid grid-cols-1 gap-1 text-lg">
          <div className="flex items-center gap-2">
            <TermIcon field="trade" trade={draft.trade} />
            <dt className="inline font-semibold">{fieldLabel('trade', language)}: </dt>
            <dd className="inline">{draft.trade}</dd>
          </div>
          <div className="flex items-center gap-2">
            <TermIcon field="rate_amount" trade={draft.trade} />
            <dt className="inline font-semibold">{fieldLabel('rate_amount', language)}: </dt>
            <dd className="inline">{formatRate(draft.rate_amount, draft.rate_unit, language)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <TermIcon field="duration" trade={draft.trade} />
            <dt className="inline font-semibold">{fieldLabel('duration', language)}: </dt>
            <dd className="inline">{draft.duration}</dd>
          </div>
          <div className="flex items-center gap-2">
            <TermIcon field="settlement_day" trade={draft.trade} />
            <dt className="inline font-semibold">{fieldLabel('settlement_day', language)}: </dt>
            <dd className="inline">{draft.settlement_day ?? t('settlementLaterValue', language)}</dd>
          </div>
        </dl>
        <SpeakButton text={summary} label="hearAgain" />
      </section>

      <p role="status" className="text-lg font-bold">
        {t('progress', language, { n: done })}
      </p>

      <ol className="flex flex-col gap-3">
        {(['worker', 'employer'] as const).map((p) => {
          const record = consent[p]
          return (
            <li key={p} className="flex flex-col gap-1">
              {record ? (
                <>
                  <span className="text-lg font-semibold">
                    {t('agreedBy', language, { party: `${label(p, language)} (${nameOf(p)})` })} ·{' '}
                    {formatTimestamp(record.at, language).split(', ').pop()}
                  </span>
                  <span className="text-base">
                    {record.voice?.match === 'match' ? <Txt k="byVoiceMatched" /> : record.method === 'voice' ? <Txt k="byVoiceUnchecked" /> : null}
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
        <section aria-labelledby="turn-heading" className="flex flex-col gap-3">
          <h2 id="turn-heading" className="text-xl font-bold">
            {party === 'employer' && <Txt k="handOver" vars={{ party: label('employer', language) }} />}
            {party === 'worker' && <Txt k="agreeTurn" vars={{ party: label('worker', language) }} />}
          </h2>
          {practice ? (
            <Button size="lg" block onClick={() => onConsent(party, { method: 'tap', at: new Date().toISOString() })}>
              <Txt k="practiceYes" vars={{ party: label(party, language) }} />
            </Button>
          ) : (
            <>
              <p className="text-lg">
                <Txt k="agreeSay" />
              </p>
              <p role="status" className="text-lg">
                {turn.listening ? <Txt k="listeningForYou" /> : null} {turn.heard ? `${t('heard', language)}: “${turn.heard}”` : ''}
              </p>
              {!turn.listening && (
                <Button size="lg" block onClick={() => void listenFor(party)} icon={<Mic className="size-6" aria-hidden />}>
                  <Txt k={problem ? 'tryAgain' : 'startListeningYes'} />
                </Button>
              )}
            </>
          )}
        </section>
      )}

      {problem && (
        <p role="alert" className="text-lg font-semibold">
          {problem.kind === 'mismatch' && <Txt k="voiceMismatch" vars={{ party: label(problem.party, language) }} />}
          {problem.kind === 'tooShort' && <Txt k="voiceTooShort" />}
          {problem.kind === 'unclear' && <Txt k="tryAgain" />}
          {problem.kind === 'refused' && <Txt k="refused" vars={{ party: label(problem.party, language) }} />}
        </p>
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
