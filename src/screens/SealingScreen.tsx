import { useEffect, useRef, useState } from 'react'
import { Button } from '../components/Button'
import { ScreenHeading, Steps, Txt } from '../components/ui'
import { usePrefs } from '../components/prefs'
import { useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import { useSunnuState } from '../mascot/sunnuStore'

/** The last moment to stop: a short countdown with a clear "Wait, undo" before the agreement is saved. */
export function SealingScreen({ sealAt, saving, practice, onUndo }: { sealAt: number; saving: boolean; practice: boolean; onUndo: () => void }) {
  const language = useLanguage()
  const { announce } = usePrefs()
  const [now, setNow] = useState(() => Date.now())
  const undoRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    announce(t('sealingTitle', language), { speak: true })
    // The only useful action here is stopping: put it under the user's finger / switch.
    undoRef.current?.focus()
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [announce, language])
  useSunnuState('think')
  const seconds = Math.max(0, Math.ceil((sealAt - now) / 1000))
  return (
    <div className="flex flex-col items-center gap-6 text-center">
      <Steps current={3} />
      <ScreenHeading>
        <Txt k="sealingTitle" />
      </ScreenHeading>
      {practice && (
        <p className="text-lg font-semibold">
          <Txt k="practiceBanner" />
        </p>
      )}
      {saving ? (
        <p role="status" className="text-xl">
          <Txt k="savingNow" />
        </p>
      ) : (
        <>
          <p className="text-xl" aria-hidden>
            <Txt k={practice ? 'practiceEndsIn' : 'sealingIn'} vars={{ n: seconds }} />
          </p>
          <Button ref={undoRef} size="lg" block onClick={onUndo}>
            <Txt k="undo" />
          </Button>
        </>
      )}
    </div>
  )
}
