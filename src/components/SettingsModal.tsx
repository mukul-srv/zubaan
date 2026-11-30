import { KeyRound, ShieldCheck, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { resolveApiKey } from '../services/understanding'
import type { AppSettings, LlmProvider } from '../types/pact'
import { Bi } from './Bi'
import { Button } from './Button'
import { UnderstandingSettings } from './UnderstandingSettings'

interface SettingsModalProps {
  settings: AppSettings
  pactCount: number
  onSave: (patch: Partial<AppSettings>) => void
  onClearHistory: () => void
  onClose: () => void
}

const PROVIDERS: { value: LlmProvider; title: string; detail: string }[] = [
  { value: 'none', title: 'Cloud band / Off', detail: 'Kuch bhi phone se bahar nahi jaata / Nothing leaves the device (default)' },
  { value: 'groq', title: 'Groq · Llama 3.3 70B', detail: 'Jab phone par AI na ho / Used when no on-device AI' },
  { value: 'openai', title: 'OpenAI · GPT-4o mini', detail: 'Jab phone par AI na ho / Used when no on-device AI' },
]

export function SettingsModal({ settings, pactCount, onSave, onClearHistory, onClose }: SettingsModalProps) {
  const [draft, setDraft] = useState(settings)
  const [confirmClear, setConfirmClear] = useState(false)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  const keyField = draft.llmProvider === 'groq' ? 'groqApiKey' : draft.llmProvider === 'openai' ? 'openaiApiKey' : null
  const keySet = draft.llmProvider !== 'none' && resolveApiKey(draft, draft.llmProvider).length > 0

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onCancel={onClose}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-slate-900 p-0 text-slate-50 backdrop:bg-black/70 sm:m-auto sm:max-w-lg sm:rounded-3xl"
      aria-labelledby="settings-title"
    >
      <div className="flex flex-col gap-6 p-5 pb-[max(1.25rem,var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))]">
        <header className="flex items-center justify-between">
          <h2 id="settings-title" className="text-2xl font-bold">
            <Bi k="settings" />
          </h2>
          <button type="button" onClick={onClose} className="grid size-12 place-items-center rounded-xl hover:bg-slate-800" aria-label="Close / Band karein">
            <X className="size-6" />
          </button>
        </header>

        <UnderstandingSettings draft={draft} onChange={(patch) => setDraft({ ...draft, ...patch })} />

        <fieldset className="flex flex-col gap-3" disabled={draft.understandingMode === 'basic'}>
          <legend className="mb-2 text-lg font-bold">Cloud AI (optional)</legend>
          {PROVIDERS.map((p) => (
            <label
              key={p.value}
              className={`flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border-2 p-4 ${
                draft.llmProvider === p.value ? 'border-amber-400 bg-amber-400/10' : 'border-slate-700'
              }`}
            >
              <input
                type="radio"
                name="provider"
                value={p.value}
                checked={draft.llmProvider === p.value}
                onChange={() => setDraft({ ...draft, llmProvider: p.value })}
                className="size-6 accent-amber-400"
              />
              <span>
                <span className="block font-bold">{p.title}</span>
                <span className="block text-base text-slate-400">{p.detail}</span>
              </span>
            </label>
          ))}
        </fieldset>

        {keyField && (
          <div className="flex flex-col gap-2">
            <label htmlFor="api-key" className="flex items-center gap-2 text-lg font-bold">
              <KeyRound className="size-5 text-amber-400" aria-hidden />
              API key
            </label>
            <input
              id="api-key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={draft[keyField]}
              onChange={(e) => setDraft({ ...draft, [keyField]: e.target.value })}
              placeholder={draft.llmProvider === 'groq' ? 'gsk_…' : 'sk-…'}
              className="min-h-14 rounded-2xl border-2 border-slate-600 bg-slate-950 px-4 font-mono text-base focus:border-amber-400 focus:outline-none"
            />
            <p className={`text-base ${keySet ? 'text-emerald-300' : 'text-amber-300'}`}>
              {keySet ? 'Key set hai / Key is set' : 'Key not set — offline parser use hoga / offline parser will be used'}
            </p>
            <p className="flex items-start gap-2 text-sm text-slate-400">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
              Key sirf is device ke browser mein rehti hai aur seedha provider ko bheji jaati hai. Stored only in this browser and sent directly to the provider. AI output is cross-checked against the transcript; unspoken values are discarded.
            </p>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor="rate" className="text-lg font-bold">
            Bolne ki raftaar / Speech speed: {draft.speechRate.toFixed(2)}×
          </label>
          <input
            id="rate"
            type="range"
            min={0.6}
            max={1.3}
            step={0.05}
            value={draft.speechRate}
            onChange={(e) => setDraft({ ...draft, speechRate: Number(e.target.value) })}
            className="h-12 w-full accent-amber-400"
          />
        </div>

        {pactCount > 0 && (
          <div className="flex flex-col gap-2">
            {!confirmClear ? (
              <Button variant="danger" onClick={() => setConfirmClear(true)} icon={<Trash2 className="size-5" />}>
                Itihaas mitaayein / Clear {pactCount} saved
              </Button>
            ) : (
              <Button
                variant="danger"
                onClick={() => {
                  onClearHistory()
                  setConfirmClear(false)
                }}
                icon={<Trash2 className="size-5" />}
              >
                Pakka? Sab mit jaayega / Confirm delete all
              </Button>
            )}
          </div>
        )}

        <Button
          size="lg"
          block
          onClick={() => {
            onSave(draft)
            onClose()
          }}
        >
          <Bi k="save" />
        </Button>
      </div>
    </dialog>
  )
}
