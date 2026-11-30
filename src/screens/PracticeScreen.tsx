import { Button } from '../components/Button'
import { ScreenHeading, Txt } from '../components/ui'
import { DEMO_PRESETS, presetTitle, type PresetId } from '../data/presets'
import { localize } from '../i18n/languages'
import { useLanguage } from '../i18n/LanguageContext'

/** Practice runs replay a scripted conversation; nothing is recorded or saved. */
export function PracticeScreen({ onPick, onHome }: { onPick: (id: PresetId) => void; onHome: () => void }) {
  const language = useLanguage()
  return (
    <div className="flex flex-col gap-5">
      <ScreenHeading>
        <Txt k="practice" />
      </ScreenHeading>
      <p className="text-lg font-semibold">
        <Txt k="practiceBanner" />
      </p>
      <ul className="flex flex-col gap-3">
        {DEMO_PRESETS.map((preset) => (
          <li key={preset.id}>
            <Button size="lg" block variant="secondary" onClick={() => onPick(preset.id)}>
              <span className="flex flex-col">
                <span>{presetTitle(preset, language)}</span>
                <span className="text-base">{localize(preset.subtitle, language)}</span>
              </span>
            </Button>
          </li>
        ))}
      </ul>
      <Button variant="ghost" block onClick={onHome}>
        <Txt k="home" />
      </Button>
    </div>
  )
}
