import { SunnuLive } from '../mascot/Sunnu'
import { useSunnuState } from '../mascot/sunnuStore'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { ScreenHeading, Steps, Txt } from '../components/ui'
import { usePrefs } from '../components/prefs'
import { useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import { recordTrace } from '../services/trace/trace'
import { understandTranscript, type EngineTrace } from '../services/understanding'
import type { AppSettings, CaptureResult, ParseOutcome } from '../types/pact'

interface ParsingScreenProps {
  capture: CaptureResult
  settings: AppSettings
  onParsed: (outcome: ParseOutcome) => void
  onRelisten: () => void
}

/** Only shown when understanding takes longer than this; fast results go straight to Check. */
const SHOW_AFTER_MS = 500

function traceEngine(e: EngineTrace): void {
  if (e.type === 'attempt') recordTrace({ step: 'engine', ms: e.ms, ok: e.ok, detail: `${e.engine} #${e.attempt}${e.error ? ` ${e.error}` : ''}` })
  else recordTrace({ step: 'fallback', detail: `${e.from} -> ${e.to}` })
}

function foundNothing(outcome: ParseOutcome): boolean {
  const d = outcome.draft
  return !d.trade && d.rate_amount === null && !d.duration && !d.settlement_day && d.perks.length === 0
}

export function ParsingScreen({ capture, settings, onParsed, onRelisten }: ParsingScreenProps) {
  const language = useLanguage()
  const { announce } = usePrefs()
  const [visible, setVisible] = useState(false)
  const [failed, setFailed] = useState<ParseOutcome | null>(null)
  const latest = useRef({ onParsed, announce, language })
  useEffect(() => {
    latest.current = { onParsed, announce, language }
  })

  useEffect(() => {
    let cancelled = false
    const show = setTimeout(() => setVisible(true), SHOW_AFTER_MS)
    void understandTranscript(capture.transcript, settings, undefined, traceEngine).then((outcome) => {
      if (cancelled) return
      if (foundNothing(outcome)) {
        setFailed(outcome)
        setVisible(true)
        latest.current.announce(t('understandFailed', latest.current.language), { speak: true })
        return
      }
      latest.current.onParsed(outcome)
    })
    return () => {
      cancelled = true
      clearTimeout(show)
    }
  }, [capture, settings])

  // While the words are being understood Sunnu thinks, large; if nothing was found he looks worried.
  useSunnuState(failed ? 'concern' : 'think', { hero: visible && !failed })

  if (!visible) return <Steps current={1} />

  if (failed) {
    return (
      <div className="flex flex-col gap-5">
        <Steps current={1} />
        <ScreenHeading>
          <Txt k="understandFailed" />
        </ScreenHeading>
        <p role="alert" className="text-lg">
          <Txt k="understandFailedBody" />
        </p>
        <Button size="lg" block onClick={onRelisten}>
          <Txt k="speakAgain" />
        </Button>
        <Button variant="secondary" block onClick={() => onParsed(failed)}>
          <Txt k="fillMyself" />
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <Steps current={1} />
      <SunnuLive slot="hero" />
      <ScreenHeading>
        <Txt k="understandingTitle" />
      </ScreenHeading>
      <p role="status" className="text-lg">
        <Txt k="understandingNext" />
      </p>
    </div>
  )
}
