import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { LanguageToggle } from '../components/LanguageToggle'
import { ScreenHeading, SpeakButton, Txt } from '../components/ui'
import { useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import { useSunnuState } from '../mascot/sunnuStore'
import type { Language } from '../types/pact'

interface WelcomeScreenProps {
  onLanguage: (language: Language) => void
  onDone: () => void
  /** Skip setup and look around with sample agreements; the microphone is asked for only when it is needed. */
  onSample: () => void
}

async function askMic(): Promise<void> {
  try {
    const stream = await navigator.mediaDevices?.getUserMedia({ audio: true })
    stream?.getTracks().forEach((track) => track.stop())
  } catch {
    // Denied or unavailable: Home shows how to fix it.
  }
}

/** First run: pick a language, hear how it works, allow the microphone. */
export function WelcomeScreen({ onLanguage, onDone, onSample }: WelcomeScreenProps) {
  const language = useLanguage()
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const stepHeading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (step > 1) stepHeading.current?.focus()
  }, [step])
  useSunnuState('attend')
  const how = [t('how1', language), t('how2', language), t('how3', language)]

  return (
    <div className="flex flex-col gap-6">
      <ScreenHeading>
        <Txt k="welcomeTitle" />
      </ScreenHeading>
      <p className="sr-only">{t('stepOf', language, { n: step })}</p>

      {step === 1 && (
        <section aria-labelledby="lang-heading" className="flex flex-col gap-4">
          <h2 id="lang-heading" className="text-xl font-bold">
            <Txt k="chooseLanguage" />
          </h2>
          <LanguageToggle value={language} onChange={onLanguage} />
          <Button size="lg" block onClick={() => setStep(2)}>
            <Txt k="next" />
          </Button>
          <Button variant="secondary" block onClick={onSample}>
            <Txt k="sampleTry" />
          </Button>
        </section>
      )}

      {step === 2 && (
        <section aria-labelledby="how-heading" className="flex flex-col gap-4">
          <h2 id="how-heading" ref={stepHeading} tabIndex={-1} className="text-xl font-bold outline-none">
            <Txt k="welcomeHow" />
          </h2>
          <ol className="flex list-decimal flex-col gap-3 pl-6 text-lg">
            {how.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
          <SpeakButton text={how.join(' ')} />
          <Button size="lg" block onClick={() => setStep(3)}>
            <Txt k="next" />
          </Button>
          <Button variant="ghost" block onClick={() => setStep(1)}>
            <Txt k="back" />
          </Button>
        </section>
      )}

      {step === 3 && (
        <section aria-labelledby="mic-heading" className="flex flex-col gap-4">
          <h2 id="mic-heading" ref={stepHeading} tabIndex={-1} className="text-xl font-bold outline-none">
            <Txt k="allowMic" />
          </h2>
          <p className="text-lg">
            <Txt k="micWhy" />
          </p>
          <p className="text-base">
            <Txt k="micLater" />
          </p>
          <Button
            size="lg"
            block
            onClick={async () => {
              await askMic()
              onDone()
            }}
          >
            <Txt k="allowMic" />
          </Button>
          <Button variant="ghost" block onClick={() => setStep(2)}>
            <Txt k="back" />
          </Button>
        </section>
      )}
    </div>
  )
}
