import { useEffect, useState } from 'react'
import { Button } from '../components/Button'
import { ScreenHeading, Steps, Txt, usePrefs } from '../components/ui'
import { useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'

/** The last moment to stop: a short countdown with a clear "Wait, undo" before the agreement is saved. */
export function SealingScreen({ sealAt, onUndo }: { sealAt: number; onUndo: () => void }) {
  const language = useLanguage()
  const { announce } = usePrefs()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    announce(t('sealingTitle', language), { speak: true })
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [announce, language])
  const seconds = Math.max(0, Math.ceil((sealAt - now) / 1000))
  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <Steps current={3} />
      <ScreenHeading>
        <Txt k="sealingTitle" />
      </ScreenHeading>
      <p className="text-xl" aria-hidden>
        <Txt k="sealingIn" vars={{ n: seconds }} />
      </p>
      <Button size="lg" block onClick={onUndo}>
        <Txt k="undo" />
      </Button>
    </div>
  )
}
