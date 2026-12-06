import { KeyRound, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import { sha256Hex } from '../services/certificate/seal'
import { exportBackup, importBackup, loadPacts } from '../services/storage/local'
import { recordCustody } from '../services/custody/custody'
import { deviceKeys } from '../services/receipt/signing'
import { resolveApiKey } from '../services/understanding'
import { cloudVoiceAvailable } from '../services/speech/cloudVoice'
import type { AppSettings, LlmProvider } from '../types/pact'
import { Button } from './Button'
import { LanguageToggle } from './LanguageToggle'
import { ConfirmDialog, Txt } from './ui'
import { PhoneStatus } from './PhoneStatus'
import { TracePanel } from './TracePanel'
import { UnderstandingSettings } from './UnderstandingSettings'

interface SettingsModalProps {
  settings: AppSettings
  pactCount: number
  onSave: (patch: Partial<AppSettings>) => void
  onClearAll: () => void
  onRestored: () => void
  onVoiceTest: () => void
  onClose: () => void
}

const PROVIDERS: { value: LlmProvider; title: string }[] = [
  { value: 'none', title: '' },
  { value: 'groq', title: 'Groq · Llama 3.3 70B' },
  { value: 'openai', title: 'OpenAI · GPT-4o mini' },
]

const SPEEDS = [
  { key: 'slow', rate: 0.75 },
  { key: 'normal', rate: 0.95 },
  { key: 'fast', rate: 1.15 },
] as const

/** Settings apply immediately. Basic options first; engine, cloud and data tools under "Advanced". */
export function SettingsModal({ settings, pactCount, onSave, onClearAll, onRestored, onVoiceTest, onClose }: SettingsModalProps) {
  const language = useLanguage()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [pendingProvider, setPendingProvider] = useState<LlmProvider | null>(null)
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [pinError, setPinError] = useState(false)
  const [deleteText, setDeleteText] = useState('')
  // The natural voice is a hosted service: copies that cannot reach it do not offer the switch.
  const [voiceService, setVoiceService] = useState(false)
  useEffect(() => {
    let live = true
    void cloudVoiceAvailable().then((ok) => live && setVoiceService(ok))
    return () => {
      live = false
    }
  }, [])
  const [deletePin, setDeletePin] = useState('')
  const [deletePinWrong, setDeletePinWrong] = useState(false)
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  const keyField = settings.llmProvider === 'groq' ? 'groqApiKey' : settings.llmProvider === 'openai' ? 'openaiApiKey' : null
  const keySet = settings.llmProvider !== 'none' && resolveApiKey(settings, settings.llmProvider).length > 0
  const speed = SPEEDS.reduce((best, s) => (Math.abs(s.rate - settings.speechRate) < Math.abs(best.rate - settings.speechRate) ? s : best))

  const downloadBackup = () => {
    const backup = exportBackup()
    for (const pact of backup.pacts) void recordCustody(pact, { event: 'backup', via: 'download' }, deviceKeys())
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `zubaan-backup-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-slate-900 p-0 text-slate-50 backdrop:bg-black/70 sm:m-auto sm:max-w-lg sm:rounded-xl"
      aria-labelledby="settings-title"
    >
      <div className="flex flex-col gap-6 p-5 pb-[max(1.25rem,var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))]">
        <header className="flex items-center justify-between">
          <h2 id="settings-title" className="text-2xl font-bold">
            <Txt k="settings" />
          </h2>
          <button type="button" onClick={onClose} className="grid size-12 place-items-center rounded-xl hover:bg-slate-800" aria-label={t('close', language)}>
            <X className="size-6" aria-hidden />
          </button>
        </header>
        <p className="text-base">
          <Txt k="savedNote" />
        </p>

        <section aria-labelledby="basic-heading" className="flex flex-col gap-4">
          <h3 id="basic-heading" className="text-xl font-bold">
            <Txt k="basic" />
          </h3>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-lg font-bold">
              <Txt k="chooseLanguage" />
            </legend>
            <LanguageToggle value={settings.language} onChange={(l) => onSave({ language: l })} />
          </fieldset>

          <label className="flex min-h-12 items-center gap-3 text-lg">
            <input type="checkbox" checked={settings.showEnglish} onChange={(e) => onSave({ showEnglish: e.target.checked })} className="size-6" />
            <Txt k="showEnglish" />
          </label>
          {voiceService && (
            <>
              <label className="flex min-h-12 items-center gap-3 text-lg">
                <input
                  type="checkbox"
                  checked={settings.naturalVoice}
                  onChange={(e) => onSave({ naturalVoice: e.target.checked })}
                  aria-describedby="natural-voice-note"
                  className="size-6"
                />
                <Txt k="naturalVoice" />
              </label>
              <p id="natural-voice-note" className="-mt-2 text-base">
                <Txt k="naturalVoiceNote" />
              </p>
            </>
          )}
          <label className="flex min-h-12 items-center gap-3 text-lg">
            <input type="checkbox" checked={settings.voicePrompts} onChange={(e) => onSave({ voicePrompts: e.target.checked })} className="size-6" />
            <Txt k="voicePrompts" />
          </label>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-lg font-bold">
              <Txt k="voiceSpeed" />
            </legend>
            <div className="grid grid-cols-3 gap-2">
              {SPEEDS.map((s) => (
                <label key={s.key} className="flex min-h-12 items-center gap-2 text-lg">
                  <input type="radio" name="speed" checked={speed.key === s.key} onChange={() => onSave({ speechRate: s.rate })} className="size-6" />
                  <Txt k={s.key} />
                </label>
              ))}
            </div>
          </fieldset>

          <label className="flex min-h-12 items-center gap-3 text-lg">
            <input type="checkbox" checked={settings.moreTime} onChange={(e) => onSave({ moreTime: e.target.checked })} className="size-6" />
            <Txt k="moreTime" />
          </label>

          <label className="flex min-h-12 items-center gap-3 text-lg">
            <input type="checkbox" checked={settings.hideAmounts} onChange={(e) => onSave({ hideAmounts: e.target.checked })} className="size-6" />
            <Txt k="hideAmounts" />
          </label>

          <div className="flex flex-col gap-2">
            <h4 className="text-lg font-bold">
              <Txt k="appLock" />
            </h4>
            {settings.pinHash ? (
              <>
                <p className="text-base">
                  <Txt k="pinSet" />
                </p>
                <form
                  className="flex flex-col gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault()
                    const ok = (await sha256Hex(`zubaan-pin:${pin}`)) === settings.pinHash
                    setPinError(!ok)
                    setPin('')
                    if (ok) onSave({ pinHash: null })
                  }}
                >
                  <label htmlFor="current-pin" className="text-base">
                    <Txt k="currentPin" />
                  </label>
                  <input
                    id="current-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    autoComplete="current-password"
                    value={pin}
                    aria-invalid={pinError}
                    aria-describedby={pinError ? 'current-pin-error' : undefined}
                    onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, ''))}
                    className="min-h-14 rounded-xl border-2 border-slate-50 bg-slate-950 px-4 text-lg"
                  />
                  {pinError && (
                    <p id="current-pin-error" role="alert" className="text-base">
                      <Txt k="wrongPin" />
                    </p>
                  )}
                  <Button variant="secondary" type="submit" disabled={pin.length !== 4}>
                    <Txt k="removePin" />
                  </Button>
                </form>
              </>
            ) : (
              <form
                className="flex flex-col gap-2"
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (!/^[0-9]{4}$/.test(pin)) return
                  if (pin !== pin2) {
                    setPinError(true)
                    return
                  }
                  onSave({ pinHash: await sha256Hex(`zubaan-pin:${pin}`) })
                  setPin('')
                  setPin2('')
                  setPinError(false)
                }}
              >
                <label htmlFor="new-pin" className="text-base">
                  <Txt k="pinLabel" />
                </label>
                <input
                  id="new-pin"
                  type="password"
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                  autoComplete="new-password"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                  className="min-h-14 rounded-xl border-2 border-slate-50 bg-slate-950 px-4 text-lg"
                />
                <label htmlFor="new-pin-2" className="text-base">
                  <Txt k="pinConfirm" />
                </label>
                <input
                  id="new-pin-2"
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="new-password"
                  value={pin2}
                  aria-invalid={pinError}
                  aria-describedby="pin-help"
                  onChange={(e) => {
                    setPin2(e.target.value.replace(/[^0-9]/g, ''))
                    setPinError(false)
                  }}
                  className="min-h-14 rounded-xl border-2 border-slate-50 bg-slate-950 px-4 text-lg"
                />
                <p id="pin-help" role={pinError ? 'alert' : undefined} className="text-base">
                  {pinError ? <Txt k="pinMismatch" /> : <Txt k="pinForget" />}
                </p>
                <Button variant="secondary" type="submit" disabled={pin.length !== 4 || pin2.length !== 4}>
                  <Txt k="setPin" />
                </Button>
              </form>
            )}
          </div>

        </section>

        <details>
          <summary className="min-h-12 cursor-pointer text-xl font-bold">
            <Txt k="advanced" />
          </summary>
          <div className="mt-4 flex flex-col gap-6">
            <PhoneStatus settings={settings} />
            <UnderstandingSettings draft={settings} onChange={onSave} />

            <Button variant="secondary" block onClick={onVoiceTest}>
              <Txt k="vtOpen" />
            </Button>

            <TracePanel />

            <fieldset className="flex flex-col gap-3" disabled={settings.understandingMode === 'basic'}>
              <legend className="mb-2 text-lg font-bold">
                <Txt k="cloudOptional" />
              </legend>
              {PROVIDERS.map((p) => (
                <label key={p.value} className="flex min-h-14 items-center gap-3 text-lg">
                  <input
                    type="radio"
                    name="provider"
                    value={p.value}
                    checked={settings.llmProvider === p.value}
                    onChange={() => (p.value === 'none' ? onSave({ llmProvider: 'none' }) : setPendingProvider(p.value))}
                    className="size-6"
                  />
                  {p.value === 'none' ? <Txt k="cloudOff" /> : p.title}
                </label>
              ))}
            </fieldset>

            {keyField && (
              <div className="flex flex-col gap-2">
                <label htmlFor="api-key" className="flex items-center gap-2 text-lg font-bold">
                  <KeyRound className="size-5" aria-hidden />
                  API key
                </label>
                <input
                  id="api-key"
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  value={settings[keyField]}
                  onChange={(e) => onSave({ [keyField]: e.target.value })}
                  aria-describedby="api-key-status"
                  className="min-h-14 rounded-xl border-2 border-slate-50 bg-slate-950 px-4 font-mono font-medium tracking-wide text-base"
                />
                <p id="api-key-status" className="text-base">
                  {keySet ? <Txt k="keySet" /> : <Txt k="keyNotSet" />}
                </p>
                <p className="text-base">
                  <Txt k="cloudDisclosure" vars={{ p: settings.llmProvider }} />
                </p>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <Button variant="secondary" block onClick={downloadBackup} disabled={pactCount === 0} aria-describedby="backup-warn">
                <Txt k="backup" />
              </Button>
              <p id="backup-warn" className="text-base">
                <Txt k="backupWarn" />
              </p>
              <label className="flex flex-col gap-1 text-base font-semibold">
                <Txt k="restore" />
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    if (!file) return
                    try {
                      const before = new Set(loadPacts().map((p) => p.id))
                      const n = importBackup(JSON.parse(await file.text()))
                      for (const pact of loadPacts()) if (!before.has(pact.id)) void recordCustody(pact, { event: 'restored' }, deviceKeys())
                      setRestoreMsg(t('restored', language, { n }))
                      onRestored()
                    } catch (error) {
                      setRestoreMsg(error instanceof Error && error.message === 'Phone storage is full' ? t('storageFull', language) : t('restoreBad', language))
                    }
                  }}
                />
              </label>
              {restoreMsg && (
                <p role="status" className="text-base">
                  {restoreMsg}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="delete-all" className="text-lg font-bold">
                <Txt k="deleteAll" />
              </label>
              <p id="delete-all-help" className="text-base">
                <Txt k="deleteAllConfirm" />
              </p>
              <input
                id="delete-all"
                value={deleteText}
                onChange={(e) => setDeleteText(e.target.value)}
                aria-describedby="delete-all-help"
                autoComplete="off"
                className="min-h-14 rounded-xl border-2 border-slate-50 bg-slate-950 px-4 text-lg"
              />
              {settings.pinHash && (
                <>
                  <label htmlFor="delete-all-pin" className="text-base">
                    <Txt k="deleteAllPin" />
                  </label>
                  <input
                    id="delete-all-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    autoComplete="off"
                    value={deletePin}
                    aria-invalid={deletePinWrong}
                    aria-describedby={deletePinWrong ? 'delete-all-pin-error' : undefined}
                    onChange={(e) => {
                      setDeletePin(e.target.value.replace(/\D/g, ''))
                      setDeletePinWrong(false)
                    }}
                    className="min-h-14 rounded-xl border-2 border-slate-50 bg-slate-950 px-4 text-lg"
                  />
                  {deletePinWrong && (
                    <p id="delete-all-pin-error" role="alert" className="text-base font-bold">
                      <Txt k="wrongPin" />
                    </p>
                  )}
                </>
              )}
              <Button
                variant="danger"
                disabled={deleteText.trim() !== 'MITAO' || (!!settings.pinHash && deletePin.length !== 4)}
                onClick={async () => {
                  if (settings.pinHash && (await sha256Hex(`zubaan-pin:${deletePin}`)) !== settings.pinHash) {
                    setDeletePin('')
                    setDeletePinWrong(true)
                    return
                  }
                  onClearAll()
                  setDeleteText('')
                  setDeletePin('')
                }}
              >
                <Txt k="deleteAll" />
              </Button>
            </div>
          </div>
        </details>

        <Button size="lg" block variant="secondary" onClick={onClose}>
          <Txt k="close" />
        </Button>
      </div>

      {pendingProvider && (
        <ConfirmDialog
          title={PROVIDERS.find((p) => p.value === pendingProvider)?.title ?? ''}
          body={t('cloudDisclosure', language, { p: pendingProvider })}
          confirmLabel={t('ok', language)}
          cancelLabel={t('cancel', language)}
          onConfirm={() => {
            onSave({ llmProvider: pendingProvider })
            setPendingProvider(null)
          }}
          onCancel={() => setPendingProvider(null)}
        />
      )}
    </dialog>
  )
}
