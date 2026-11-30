import { Mic, Settings } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { LanguageToggle } from './components/LanguageToggle'
import { NoticeBanner } from './components/NoticeBanner'
import { SettingsModal } from './components/SettingsModal'
import { presetTranscript, type PresetId } from './data/presets'
import { useSettings } from './hooks/useSettings'
import { bilingual } from './i18n/labels'
import { languageInfo } from './i18n/languages'
import { LanguageContext } from './i18n/LanguageContext'
import { finalizeContract, initialMachine, pactReducer, type FieldEdit, type MicFailure } from './machine/pactMachine'
import { ConfirmedScreen } from './screens/ConfirmedScreen'
import { IdleScreen } from './screens/IdleScreen'
import { ListeningScreen } from './screens/ListeningScreen'
import { ParsingScreen } from './screens/ParsingScreen'
import { ReviewScreen } from './screens/ReviewScreen'
import { digestBlob, sealPact } from './services/certificate/seal'
import { getSpeechEngine } from './services/speech/recognition'
import { deleteRecording, getRecording } from './services/storage/audioStore'
import { loadPacts, pactIdExists, savePact } from './services/storage/local'
import type { CaptureResult, ConsentMethod, ParseOutcome, Party, SealedPact } from './types/pact'

export default function App() {
  const [settings, updateSettings] = useSettings()
  const [machine, dispatch] = useReducer(pactReducer, initialMachine)
  const [pacts, setPacts] = useState<SealedPact[]>(loadPacts)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [sealing, setSealing] = useState(false)
  const machineRef = useRef(machine)
  useLayoutEffect(() => {
    machineRef.current = machine
  })

  const { state, notice, demoMode } = machine
  const language = settings.language
  const speechSupported = getSpeechEngine().isSupported()

  useEffect(() => {
    document.documentElement.lang = languageInfo(language).bcp47
  }, [language])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [state.status])

  const startMic = useCallback(() => {
    if (!getSpeechEngine().isSupported()) {
      dispatch({ type: 'MIC_UNAVAILABLE', reason: 'unsupported' })
      return
    }
    dispatch({ type: 'SET_DEMO_MODE', on: false })
    dispatch({ type: 'START', source: 'mic', presetId: null, at: Date.now() })
  }, [])

  const startDemo = useCallback((presetId: PresetId) => {
    dispatch({ type: 'START', source: 'demo', presetId, at: Date.now() })
  }, [])

  const handleMicFailure = useCallback((reason: MicFailure) => dispatch({ type: 'MIC_UNAVAILABLE', reason }), [])
  const handleFinish = useCallback((capture: CaptureResult) => dispatch({ type: 'FINISH', capture }), [])
  const handleParsed = useCallback((outcome: ParseOutcome) => dispatch({ type: 'PARSED', outcome }), [])
  const handleEdit = useCallback((edit: FieldEdit) => dispatch({ type: 'EDIT', edit }), [])
  const handleConsent = useCallback(
    (party: Party, method: ConsentMethod) => dispatch({ type: 'CONSENT', party, method, at: new Date().toISOString() }),
    [],
  )
  const handleRevoke = useCallback((party: Party) => dispatch({ type: 'REVOKE', party }), [])

  const handleCancel = useCallback(() => {
    const current = machineRef.current.state
    const recordingId =
      current.status === 'PARSING' || current.status === 'REVIEW_AND_READBACK' ? current.capture.recordingId : null
    if (recordingId) void deleteRecording(recordingId)
    dispatch({ type: 'CANCEL' })
  }, [])

  const handleSeal = useCallback(async () => {
    const current = machineRef.current.state
    if (current.status !== 'REVIEW_AND_READBACK' || !current.consent.worker || !current.consent.employer) return
    const contract = finalizeContract(current.draft)
    if (!contract) return
    setSealing(true)
    try {
      const recording = current.capture.recordingId ? await getRecording(current.capture.recordingId) : null
      const pact = await sealPact({
        contract,
        consent: { worker: current.consent.worker, employer: current.consent.employer },
        language,
        source: current.capture.source,
        parserEngine: current.engine,
        recordingId: recording ? current.capture.recordingId : null,
        audioDigest: await digestBlob(recording),
        peaks: current.capture.peaks,
        insights: current.insights,
        now: new Date(),
        exists: pactIdExists,
      })
      setPacts(savePact(pact))
      dispatch({ type: 'SEALED', pact })
    } catch (error) {
      dispatch({
        type: 'NOTIFY',
        notice: {
          tone: 'error',
          title: 'Seal nahi ho paaya / Sealing failed',
          body: error instanceof Error ? error.message : 'Unknown error. Kripya dobara koshish karein.',
        },
      })
    } finally {
      setSealing(false)
    }
  }, [language])

  const clearHistory = useCallback(() => {
    for (const pact of loadPacts()) {
      if (pact.recordingId) void deleteRecording(pact.recordingId)
    }
    localStorage.removeItem('zubaan.pacts.v1')
    setPacts([])
  }, [])

  const tagline = bilingual('appTagline', language)
  const busy = state.status === 'LISTENING' || state.status === 'PARSING'

  return (
    <LanguageContext.Provider value={language}>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 z-40 h-[var(--safe-area-inset-top,env(safe-area-inset-top))] bg-slate-900"
      />
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col gap-5 px-4 pt-[max(1rem,var(--safe-area-inset-top,env(safe-area-inset-top)))] pb-[max(1.5rem,var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))]">
        <header className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => !busy && dispatch({ type: 'RESET' })}
            className="flex min-h-12 flex-1 items-center gap-3 text-left"
            aria-label="Zubaan home"
          >
            <span className="grid size-12 place-items-center rounded-2xl bg-amber-400 text-slate-900">
              <Mic className="size-7" strokeWidth={2.5} aria-hidden />
            </span>
            <span className="leading-tight">
              <span className="block text-2xl font-black tracking-tight text-amber-400">Zubaan</span>
              <span className="block text-base text-slate-300">
                {tagline.primary} <span className="text-slate-500">/ {tagline.secondary}</span>
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            disabled={busy}
            className="grid size-12 place-items-center rounded-2xl border-2 border-slate-700 text-slate-200 hover:border-amber-400 disabled:opacity-40"
            aria-label="Settings"
          >
            <Settings className="size-6" />
          </button>
        </header>

        <LanguageToggle value={language} onChange={(l) => updateSettings({ language: l })} disabled={busy} />

        {notice && <NoticeBanner notice={notice} onDismiss={() => dispatch({ type: 'DISMISS_NOTICE' })} />}

        <main className="flex-1">
          {state.status === 'IDLE' && (
            <IdleScreen
              demoMode={demoMode}
              speechSupported={speechSupported}
              pacts={pacts}
              onRecord={startMic}
              onDemo={startDemo}
              onOpenPact={(pact) => dispatch({ type: 'OPEN_PACT', pact })}
            />
          )}
          {state.status === 'LISTENING' && (
            <ListeningScreen
              key={state.startedAt}
              source={state.source}
              presetTranscript={state.presetId ? presetTranscript(state.presetId, language) : null}
              language={language}
              speechRate={settings.speechRate}
              onFinish={handleFinish}
              onCancel={handleCancel}
              onMicFailure={handleMicFailure}
            />
          )}
          {state.status === 'PARSING' && <ParsingScreen capture={state.capture} settings={settings} onParsed={handleParsed} />}
          {state.status === 'REVIEW_AND_READBACK' && (
            <ReviewScreen
              draft={state.draft}
              consent={state.consent}
              source={state.capture.source}
              engine={state.engine}
              tier={state.tier}
              insights={state.insights}
              speechRate={settings.speechRate}
              sealing={sealing}
              onEdit={handleEdit}
              onConsent={handleConsent}
              onRevoke={handleRevoke}
              onSeal={() => void handleSeal()}
              onCancel={handleCancel}
            />
          )}
          {state.status === 'CONFIRMED' && (
            <ConfirmedScreen
              key={state.pact.id}
              pact={state.pact}
              fresh={state.fresh}
              speechRate={settings.speechRate}
              onNew={() => dispatch({ type: 'RESET' })}
            />
          )}
        </main>

        <footer className="text-center text-sm text-slate-500">
          Sab kuch is phone par hi rehta hai · Everything stays on this device
        </footer>
      </div>

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          pactCount={pacts.length}
          onSave={updateSettings}
          onClearHistory={clearHistory}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </LanguageContext.Provider>
  )
}
