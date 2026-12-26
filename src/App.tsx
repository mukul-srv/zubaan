import { Settings } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'react'
import { BottomNav, type NavTab } from './components/BottomNav'
import { TuningDialButton, TuningSheet } from './components/TuningDial'
import { NoticeBanner } from './components/NoticeBanner'
import { ErrorBoundary } from './components/ErrorBoundary'
import { routeFromHash, stateForRoute, type DemoRoute } from './demoRoutes'
import { Announcer, ConfirmDialog, Txt } from './components/ui'
import { PrefsContext, type Prefs } from './components/prefs'
import { presetTranscript, type PresetId } from './data/presets'
import { useSettings } from './hooks/useSettings'
import { formatRate } from './i18n/format'
import { languageInfo, synthesisLang } from './i18n/languages'
import { LanguageContext } from './i18n/LanguageContext'
import { SunnuLive } from './mascot/Sunnu'
import { useSunnuConcern } from './mascot/sunnuStore'
import { loadLocale, localeReady } from './i18n/locales'
import { t } from './i18n/ui'
import {
  finalizeContract,
  initialMachine,
  pactReducer,
  SEAL_UNDO_MS,
  releasableRecordingIds,
  type FieldEdit,
  type MachineState,
  type MicFailure,
} from './machine/pactMachine'
import { AgreeScreen } from './screens/AgreeScreen'
import { HisaabScreen } from './screens/HisaabScreen'
import { AgreementsScreen } from './screens/AgreementsScreen'
import { CheckScreen } from './screens/CheckScreen'
import { ConfirmedScreen } from './screens/ConfirmedScreen'
import { EnrollScreen } from './screens/EnrollScreen'
import { IdleScreen, type ResumeSummary } from './screens/IdleScreen'
import { ListeningScreen } from './screens/ListeningScreen'
import { LockScreen } from './screens/LockScreen'
import { ParsingScreen } from './screens/ParsingScreen'
import { PracticeScreen } from './screens/PracticeScreen'
import { SealingScreen } from './screens/SealingScreen'
import { WelcomeScreen } from './screens/WelcomeScreen'
// Screens most sessions never open are separate downloads.
const SettingsModal = lazy(() => import('./components/SettingsModal').then((m) => ({ default: m.SettingsModal })))
const AskScreen = lazy(() => import('./screens/AskScreen').then((m) => ({ default: m.AskScreen })))
const VoiceTestScreen = lazy(() => import('./screens/VoiceTestScreen').then((m) => ({ default: m.VoiceTestScreen })))
const VerifyScreen = lazy(() => import('./screens/VerifyScreen').then((m) => ({ default: m.VerifyScreen })))
const PaperScreen = lazy(() => import('./screens/PaperScreen').then((m) => ({ default: m.PaperScreen })))
import { digestBlob, sealPact } from './services/certificate/seal'
import { deviceKeys, signFingerprint } from './services/receipt/signing'
import { custodyOf, recordCustody } from './services/custody/custody'
import { openUrl, shareOrSaveFile, shareText, type ShareVia } from './services/share/platform'
import { buildDashboard } from './services/ledger/derive'
import { buildStatement } from './services/ledger/statement'
import { buildSampleData } from './services/sample/sampleData'
import { getSpeechEngine } from './services/speech/recognition'
import { cloudVoiceSupports, setCloudVoiceEnabled } from './services/speech/cloudVoice'
import { speak } from './services/speech/synthesis'
import { deleteRecording, getRecording } from './services/storage/audioStore'
import {
  appendLedger,
  loadLedger,
  removeSampleData,
  saveSampleData,
  saveVoices,
  clearAllData,
  clearDraft,
  deletePact,
  loadDeleted,
  loadDraft,
  loadMeta,
  loadSettings,
  loadPacts,
  pactIdExists,
  saveDraft,
  savePact,
  updateMeta,
} from './services/storage/local'
import { resumeCopy } from './i18n/resume'
import { recordTrace, traceSessionId } from './services/trace/trace'
import { restoreCheckpoint, serializeCheckpoint } from './machine/checkpoint'
import type { LedgerEntry, SealedPact } from './types/pact'

type View = 'session' | 'agreements' | 'verify' | 'practice' | 'voicetest' | 'hisaab' | 'paper' | 'ask'

function readSavedDraft(): { state: MachineState } | null {
  const state = restoreCheckpoint(loadDraft())
  return state ? { state } : null
}

function verifyCodeFromHash(): string | null {
  const match = /^#verify=(.+)$/.exec(window.location.hash)
  if (!match) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    // A broken link still opens the checker, which then reports "no valid code".
    return match[1]
  }
}

/** Every recording a sealed pact owns: the conversation, each consent / enrolment clip and each hisaab "haan". */
function pactRecordingIds(pact: SealedPact, chain: LedgerEntry[] = []): string[] {
  return [
    ...chain.map((r) => r.confirmedBy?.clipId),
    pact.recordingId,
    pact.consent.worker.voice?.clipId,
    pact.consent.employer.voice?.clipId,
    pact.recordingConsent?.worker.clipId,
    pact.recordingConsent?.employer.clipId,
  ].filter((id): id is string => !!id)
}

function releaseSessionAudio(state: MachineState, action: 'resume' | 'discard') {
  const chains = loadLedger()
  const sealedIds = loadPacts().flatMap((pact) => pactRecordingIds(pact, chains[pact.id]))
  for (const id of releasableRecordingIds(state, sealedIds, action === 'resume')) void deleteRecording(id)
}

export default function App() {
  const [settings, updateSettings] = useSettings()
  const [machine, dispatch] = useReducer(pactReducer, initialMachine)
  const [pacts, setPacts] = useState<SealedPact[]>(loadPacts)
  const [meta, setMeta] = useState(loadMeta)
  const [deleted, setDeleted] = useState(loadDeleted)
  const [ledger, setLedger] = useState(loadLedger)
  /** The agreement shown by the hisaab and paper views. */
  const [focusId, setFocusId] = useState<string | null>(null)
  /** Where back from an account leads: the list it was opened from, Ask, or home. */
  const [hisaabFrom, setHisaabFrom] = useState<View>('session')
  const hisaabFromRef = useRef<View>('session')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [languageOpen, setLanguageOpen] = useState(false)
  const [initialVerify] = useState(verifyCodeFromHash)
  const [view, setView] = useState<View>(initialVerify ? 'verify' : 'session')
  const [locked, setLocked] = useState(() => settings.pinHash !== null)
  const [savedDraft, setSavedDraft] = useState(readSavedDraft)
  const [backConfirm, setBackConfirm] = useState(false)
  /** Where back from a reopened agreement leads: the list it was opened from, or home. */
  const [returnTo, setReturnTo] = useState<View>('session')
  const [announcement, setAnnouncement] = useState({ text: '', screen: '' })
  /** Demo route from the URL (#/check, #/done, ...): no gating, jump straight to the screen. */
  const [demoRoute, setDemoRoute] = useState<DemoRoute | null>(() => routeFromHash(window.location.hash))
  const machineRef = useRef(machine)
  const lockedRef = useRef(locked)
  const languageRef = useRef(settings.language)
  const returnToRef = useRef<View>('session')
  useLayoutEffect(() => {
    languageRef.current = settings.language
    lockedRef.current = locked
    hisaabFromRef.current = hisaabFrom
    machineRef.current = machine
    returnToRef.current = returnTo
  })

  const { state, notice, demoMode } = machine
  // Errors and a missing mic make Sunnu look worried, whatever screen he is on.
  useSunnuConcern(notice?.tone === 'error')
  const language = settings.language
  const speechSupported = getSpeechEngine().isSupported()

  // The privacy note mentions the natural-voice service only where it really answers (the hosted app), not on a
  // self-hosted copy without it.
  const [cloudVoiceLive, setCloudVoiceLive] = useState(false)
  useEffect(() => {
    setCloudVoiceEnabled(settings.naturalVoice)
    let live = true
    if (settings.naturalVoice) void cloudVoiceSupports(synthesisLang(settings.language)).then((ok) => live && setCloudVoiceLive(ok))
    else setCloudVoiceLive(false)
    return () => {
      live = false
    }
  }, [settings.naturalVoice, settings.language])

  // Demo routes: every screen reachable by URL, with a sample agreement and no welcome in the way. The app lock
  // still applies: with a PIN set, a typed URL never shows anything until the PIN is entered.
  useEffect(() => {
    const apply = async () => {
      const route = routeFromHash(window.location.hash)
      setDemoRoute(route)
      if (!route) return
      // A route change by hash also fires popstate, which on a session screen asks "discard?"; the new route wins.
      setBackConfirm(false)
      if (loadSettings().pinHash && lockedRef.current) return
      setSettingsOpen(route === 'settings')
      const viewFor: Partial<Record<DemoRoute, View>> = {
        agreements: 'agreements',
        verify: 'verify',
        practice: 'practice',
        voicetest: 'voicetest',
        hisaab: 'hisaab',
        paper: 'paper',
        ask: 'ask',
      }
      if (route === 'hisaab' || route === 'paper' || route === 'ask' || route === 'dashboard') {
        // These screens need agreements with a history: add the sample set once if the phone has none.
        let current = loadPacts()
        if (!current.length) {
          const sample = await buildSampleData(languageRef.current)
          saveSampleData(sample.pacts, sample.ledger)
          current = loadPacts()
          setPacts(current)
          setLedger(loadLedger())
          setMeta(loadMeta())
        }
        setFocusId(current[0]?.id ?? null)
      }
      setView(viewFor[route] ?? 'session')
      const target = await stateForRoute(route)
      dispatch({ type: 'RESET' })
      if (target) dispatch({ type: 'RESTORE', state: target })
    }
    void apply()
    window.addEventListener('hashchange', apply)
    return () => window.removeEventListener('hashchange', apply)
  }, [])

  // Switching to a language whose words have not downloaded yet: fetch them, then draw again.
  const [, setLocaleTick] = useState(0)
  useEffect(() => {
    if (!localeReady(language)) void loadLocale(language).then(() => setLocaleTick((n) => n + 1))
  }, [language])

  useEffect(() => {
    document.documentElement.lang = languageInfo(language).bcp47
    document.documentElement.dir = languageInfo(language).rtl ? 'rtl' : 'ltr'
  }, [language])

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [state.status, view])
  const screenKey = `${state.status}:${view}`
  const screenKeyRef = useRef(screenKey)
  useLayoutEffect(() => {
    screenKeyRef.current = screenKey
  })

  const announce = useCallback(
    (text: string, opts?: { speak?: boolean }) => {
      setAnnouncement({ text, screen: screenKeyRef.current })
      if (opts?.speak && settings.voicePrompts) void speak(text, { lang: synthesisLang(language), rate: settings.speechRate })
    },
    [settings.voicePrompts, settings.speechRate, language],
  )

  const prefs: Prefs = useMemo(
    () => ({
      showEnglish: settings.showEnglish,
      voicePrompts: settings.voicePrompts,
      speechRate: settings.speechRate,
      hideAmounts: settings.hideAmounts,
      moreTime: settings.moreTime,
      announce,
    }),
    [settings.showEnglish, settings.voicePrompts, settings.speechRate, settings.hideAmounts, settings.moreTime, announce],
  )

  // Keep an unfinished agreement across reloads, calls and lock screens.
  useEffect(() => {
    const checkpoint = serializeCheckpoint(state)
    if (checkpoint) {
      saveDraft(checkpoint)
    } else if (state.status === 'CONFIRMED' || (state.status === 'IDLE' && !savedDraft)) {
      clearDraft()
    }
  }, [state, savedDraft])

  // Trace: one event per step change, with the time spent in the step before it.
  const lastStep = useRef({ status: state.status, at: traceSessionId })
  useEffect(() => {
    const now = Date.now()
    if (lastStep.current.status === state.status) return
    recordTrace({ step: state.status, at: now, ms: now - lastStep.current.at, detail: `from ${lastStep.current.status}` })
    lastStep.current = { status: state.status, at: now }
  }, [state.status])

  // Information (not warnings or errors) clears itself after a while, or as soon as the screen changes.
  useEffect(() => {
    if (notice?.tone !== 'info') return
    const timer = setTimeout(() => dispatch({ type: 'DISMISS_NOTICE' }), 6000)
    return () => clearTimeout(timer)
  }, [notice])
  // Only a notice that was already showing on the previous screen is cleared (a notice raised by the move itself,
  // like "Agreement deleted", stays).
  const noticeScreen = useRef({ key: `${view}:${state.status}`, notice })
  useEffect(() => {
    const key = `${view}:${state.status}`
    const prev = noticeScreen.current
    if (prev.key !== key && notice?.tone === 'info' && notice === prev.notice) dispatch({ type: 'DISMISS_NOTICE' })
    noticeScreen.current = { key, notice }
  }, [view, state.status, notice])

  const goHome = useCallback(() => {
    setView('session')
    dispatch({ type: 'RESET' })
  }, [])

  const startMic = useCallback((renewOf: SealedPact | null = null) => {
    if (!getSpeechEngine().isSupported()) {
      dispatch({ type: 'MIC_UNAVAILABLE', reason: 'unsupported' })
      return
    }
    setView('session')
    dispatch({ type: 'SET_DEMO_MODE', on: false })
    dispatch({ type: 'START', source: 'mic', presetId: null, at: Date.now(), renewOf })
  }, [])

  const startPractice = useCallback((presetId: PresetId) => {
    setView('session')
    dispatch({ type: 'START', source: 'demo', presetId, at: Date.now() })
  }, [])

  const discardSession = useCallback(() => {
    releaseSessionAudio(machineRef.current.state, 'discard')
    clearDraft()
    setBackConfirm(false)
    dispatch({ type: 'CANCEL' })
  }, [])

  const handleMicFailure = useCallback((reason: MicFailure) => dispatch({ type: 'MIC_UNAVAILABLE', reason }), [])
  const handleEdit = useCallback((edit: FieldEdit) => dispatch({ type: 'EDIT', edit, language }), [language])

  // Seal once the undo window has passed. Practice runs are shown but never saved.
  useEffect(() => {
    if (state.status !== 'SEALING') return
    const timer = setTimeout(async () => {
      const current = machineRef.current.state
      if (current.status !== 'SEALING' || current.saving) return
      dispatch({ type: 'SAVE_START' })
      const contract = finalizeContract(current.draft)
      if (!contract) return
      try {
        const recording = current.capture.recordingId ? await getRecording(current.capture.recordingId) : null
        const pact = await sealPact({
          contract,
          consent: current.consent,
          language,
          source: current.capture.source,
          parserEngine: current.engine,
          recordingId: recording ? current.capture.recordingId : null,
          audioDigest: await digestBlob(recording),
          peaks: current.capture.peaks,
          insights: current.insights,
          recordingConsent: current.recordingConsent ?? undefined,
          replaces: current.renewOf?.id ?? null,
          history: current.history,
          now: new Date(),
          exists: pactIdExists,
        })
        // Sign the fingerprint with this phone's key so nobody else can remake the receipt with other terms.
        const keys = current.source === 'demo' ? null : await deviceKeys()
        if (keys) pact.signature = await signFingerprint(keys, pact.fingerprint)
        if (current.source !== 'demo') {
          setPacts(savePact(pact))
          saveVoices(pact.id, current.voices)
          void recordCustody(pact, { event: 'sealed' }, deviceKeys())
        }
        clearDraft()
        setSavedDraft(null)
        dispatch({ type: 'SEALED', pact })
      } catch (error) {
        dispatch({
          type: 'SEAL_FAILED',
          notice: {
            tone: 'error',
            title: t('sealFailed', language),
            body: error instanceof Error ? (error.message === 'storageFull' ? t('storageFull', language) : error.message) : '',
          },
        })
      }
    }, Math.max(0, state.sealAt - Date.now()))
    return () => clearTimeout(timer)
  }, [state, language])

  const deleteOne = useCallback(
    (pact: SealedPact) => {
      for (const id of pactRecordingIds(pact, loadLedger()[pact.id])) void deleteRecording(id)
      setPacts(deletePact(pact.id))
      setLedger(loadLedger())
      setDeleted(loadDeleted())
      goHome()
      dispatch({ type: 'NOTIFY', notice: { tone: 'info', title: t('deletedNotice', language, { id: pact.id }), body: '' } })
    },
    [goHome, language],
  )

  const clearAll = useCallback(() => {
    const chains = loadLedger()
    for (const pact of loadPacts()) for (const id of pactRecordingIds(pact, chains[pact.id])) void deleteRecording(id)
    clearAllData()
    setLedger({})
    setPacts([])
    setMeta({})
    setDeleted([])
    setSavedDraft(null)
  }, [])

  const addSample = useCallback(async () => {
    const sample = await buildSampleData(language)
    saveSampleData(sample.pacts, sample.ledger)
    setPacts(loadPacts())
    setLedger(loadLedger())
    setMeta(loadMeta())
    dispatch({ type: 'NOTIFY', notice: { tone: 'info', title: t('sampleLoaded', language), body: '' } })
  }, [language])

  const dropSample = useCallback(() => {
    setPacts(removeSampleData())
    setLedger(loadLedger())
    setMeta(loadMeta())
    setView('session')
    dispatch({ type: 'NOTIFY', notice: { tone: 'info', title: t('sampleRemoved', language), body: '' } })
  }, [language])

  const openHisaab = useCallback((pact: SealedPact, from: View = 'session') => {
    dispatch({ type: 'RESET' })
    setFocusId(pact.id)
    setHisaabFrom(from)
    setView('hisaab')
  }, [])

  const appendRows = useCallback((pactId: string, rows: LedgerEntry[]) => {
    setLedger(appendLedger(pactId, rows))
  }, [])

  const markCopySent = useCallback((id: string, via: ShareVia) => {
    setMeta(updateMeta(id, { copySentAt: new Date().toISOString(), copySentVia: via }))
    const pact = loadPacts().find((p) => p.id === id)
    if (pact) void recordCustody(pact, { event: 'copy-sent', via }, deviceKeys())
  }, [])

  // Android / browser back: one step back inside the app; only Home lets the app close.
  const atHome = view === 'session' && state.status === 'IDLE' && !settingsOpen && !languageOpen
  useEffect(() => {
    if (!atHome && !(window.history.state as { zb?: boolean } | null)?.zb) window.history.pushState({ zb: true }, '')
  })
  useEffect(() => {
    const onPop = () => {
      const current = machineRef.current.state
      if (settingsOpen) setSettingsOpen(false)
      else if (languageOpen) setLanguageOpen(false)
      else if (view === 'paper') setView('hisaab')
      else if (view === 'hisaab') setView(hisaabFromRef.current)
      else if (view !== 'session') setView('session')
      else if (current.status === 'ENROLL') discardSession()
      else if (current.status === 'LISTENING' || current.status === 'CHECK') setBackConfirm(true)
      else if (current.status === 'AGREE') dispatch({ type: 'BACK_TO_CHECK' })
      else if (current.status === 'SEALING' && !current.saving) dispatch({ type: 'UNDO_SEAL' })
      else if (current.status === 'CONFIRMED') {
        dispatch({ type: 'RESET' })
        setView(returnToRef.current)
        setReturnTo('session')
      }
      if (!(current.status === 'IDLE' && view === 'session' && !settingsOpen && !languageOpen)) window.history.pushState({ zb: true }, '')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [settingsOpen, languageOpen, view, discardSession])

  const resume: ResumeSummary | null =
    savedDraft
      ? {
          label: [
            resumeCopy(savedDraft.state.status as 'ENROLL', language),
            ...('draft' in savedDraft.state
              ? [savedDraft.state.draft.worker_name, savedDraft.state.draft.trade, formatRate(savedDraft.state.draft.rate_amount, savedDraft.state.draft.rate_unit, language)]
              : []),
          ]
            .filter(Boolean)
            .join(' · '),
        }
      : null

  const gated = (!demoRoute && !settings.onboarded) || (locked && !!settings.pinHash)
  const busy = state.status === 'LISTENING' || state.status === 'PARSING' || state.status === 'ENROLL' || state.status === 'SEALING'
  const inSession = state.status !== 'IDLE' && state.status !== 'CONFIRMED'
  const cloudOn = settings.llmProvider !== 'none' && settings.understandingMode !== 'basic'
  const speechNote = getSpeechEngine().name === 'web-speech' ? t('speechServiceWeb', language) : t('speechServiceNative', language)
  const privacyNotes = [
    cloudOn ? t('privacyCloud', language, { p: settings.llmProvider }) : t('privacyLocal', language),
    speechNote,
    ...(settings.naturalVoice && cloudVoiceLive ? [t('naturalVoiceNote', language)] : []),
  ]
  const privacy = privacyNotes.join(' ')
  const replacedIds = new Set(pacts.map((p) => p.replaces).filter((id): id is string => !!id))
  const dashboard = buildDashboard(pacts, ledger, new Date(), replacedIds)
  const hasSample = pacts.some((p) => meta[p.id]?.sample)
  const focusPact = focusId ? (pacts.find((p) => p.id === focusId) ?? null) : null
  const confirmedPact = state.status === 'CONFIRMED' ? state.pact : null
  const replacedBy = confirmedPact ? pacts.find((p) => p.replaces === confirmedPact.id)?.id : undefined

  const showNav = !gated && !inSession && view !== 'paper' && view !== 'voicetest'
  const navTab: NavTab | null =
    view === 'session' && state.status === 'IDLE' ? 'home' : view === 'agreements' || view === 'hisaab' ? 'agreements' : view === 'ask' ? 'ask' : view === 'verify' ? 'check' : null

  let body: React.ReactNode
  if ((demoRoute === 'welcome' && !(locked && settings.pinHash)) || (!settings.onboarded && !demoRoute)) {
    body = (
      <WelcomeScreen
        onLanguage={(l) => updateSettings({ language: l })}
        onDone={() => updateSettings({ onboarded: true })}
        onSample={() => {
          updateSettings({ onboarded: true })
          void addSample()
        }}
      />
    )
  } else if (locked && settings.pinHash) {
    body = (
      <LockScreen
        pinHash={settings.pinHash}
        onUnlock={() => {
          setLocked(false)
          lockedRef.current = false
          // A screen asked for by URL opens once the PIN is right.
          if (routeFromHash(window.location.hash)) window.dispatchEvent(new HashChangeEvent('hashchange'))
        }}
      />
    )
  } else if (view === 'agreements') {
    body = (
      <AgreementsScreen
        pacts={pacts}
        meta={meta}
        deleted={deleted}
        onOpen={(pact) => openHisaab(pact, 'agreements')}
        onStart={() => startMic()}
        onHome={goHome}
      />
    )
  } else if ((view === 'hisaab' || view === 'paper') && focusPact) {
    body =
      view === 'hisaab' ? (
        <HisaabScreen
          key={focusPact.id}
          pact={focusPact}
          chain={ledger[focusPact.id] ?? []}
          sample={!!meta[focusPact.id]?.sample}
          onAppend={(rows) => appendRows(focusPact.id, rows)}
          onOpenReceipt={() => {
            setReturnTo('hisaab')
            setView('session')
            dispatch({ type: 'OPEN_PACT', pact: focusPact })
          }}
          onPaper={() => setView('paper')}
          onShare={async (h, via) => {
            // The statement goes to the worker, so it is written in the worker's language.
            const lang = focusPact.recordingConsent?.languages?.worker ?? language
            await loadLocale(lang)
            const { text } = await buildStatement(focusPact, ledger[focusPact.id] ?? [], h, lang)
            if (via === 'whatsapp') await openUrl(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`)
            else if (via === 'telegram') await openUrl(`https://t.me/share/url?url=${encodeURIComponent(t('statementHeader', lang, { id: focusPact.id }))}&text=${encodeURIComponent(text)}`)
            else if (via === 'copy') await navigator.clipboard?.writeText(text)
            else await shareText(text)
            void recordCustody(focusPact, { event: 'statement-sent', via }, deviceKeys())
          }}
          onBack={() => (hisaabFrom === 'session' ? goHome() : setView(hisaabFrom))}
        />
      ) : (
        <PaperScreen
          pact={focusPact}
          chain={ledger[focusPact.id] ?? []}
          custody={custodyOf(focusPact.id)}
          sample={!!meta[focusPact.id]?.sample}
          onPrinted={() => recordCustody(focusPact, { event: 'paper' }, deviceKeys())}
          onEvidence={async () => {
            const { buildEvidencePack } = await import('./services/evidence/bundle')
            const pack = await buildEvidencePack({
              pact: focusPact,
              chain: ledger[focusPact.id] ?? [],
              custody: custodyOf(focusPact.id),
              sample: !!meta[focusPact.id]?.sample,
              getBlob: getRecording,
              device: navigator.userAgent,
            })
            const via = await shareOrSaveFile(t('evidenceShareText', language, { id: focusPact.id }), pack.fileName, new Blob([pack.bytes], { type: 'application/zip' }))
            await recordCustody(focusPact, { event: 'evidence-pack', via, digest: pack.sumsDigest }, deviceKeys())
            return pack
          }}
          onBack={() => setView('hisaab')}
        />
      )
  } else if (view === 'ask') {
    body = <AskScreen pacts={pacts} ledger={ledger} replaced={replacedIds} onOpenHisaab={(pact) => openHisaab(pact, 'ask')} onSample={() => void addSample()} />
  } else if (view === 'verify') {
    body = <VerifyScreen pacts={pacts} ledger={ledger} initialCode={initialVerify} onHome={goHome} />
  } else if (view === 'voicetest') {
    body = <VoiceTestScreen onHome={goHome} />
  } else if (view === 'practice') {
    body = <PracticeScreen onPick={startPractice} onHome={goHome} />
  } else {
    switch (state.status) {
      case 'IDLE':
        body = (
          <IdleScreen
            micBlocked={demoMode}
            speechSupported={speechSupported}
            pacts={pacts}
            meta={meta}
            dashboard={dashboard}
            hasSample={hasSample}
            onSample={() => void addSample()}
            onRemoveSample={dropSample}
            onOpenHisaab={openHisaab}
            deletedCount={deleted.length}
            privacy={privacy}
            resume={resume}
            onRecord={() => startMic()}
            onPractice={() => setView('practice')}
            onAllAgreements={() => setView('agreements')}
            onCheckReceipt={() => setView('verify')}
            onResume={() => {
              // Re-validated now so a sealing window starts fresh from this moment, not from when the app opened.
              const restored = savedDraft ? restoreCheckpoint(serializeCheckpoint(savedDraft.state)) : null
              if (restored) {
                releaseSessionAudio(restored, 'resume')
                dispatch({ type: 'RESTORE', state: restored })
                recordTrace({ step: 'resume', detail: restored.status })
                if (restored.status === 'LISTENING' || restored.status === 'ENROLL') {
                  dispatch({ type: 'NOTIFY', notice: { tone: 'info', title: resumeCopy('restartTitle', language), body: resumeCopy('restartBody', language) } })
                }
              }
              setSavedDraft(null)
            }}
            onDiscardResume={() => {
              if (savedDraft) releaseSessionAudio(savedDraft.state, 'discard')
              clearDraft()
              setSavedDraft(null)
            }}
          />
        )
        break
      case 'ENROLL':
        body = (
          <EnrollScreen
            renewOfId={state.renewOf?.id ?? null}
            privacyNotes={privacyNotes}
            onEnrolled={(recordingConsent, voices) => dispatch({ type: 'ENROLLED', recordingConsent, voices, at: Date.now() })}
            onCancel={discardSession}
            onMicFailure={(kind) => {
              releaseSessionAudio(machineRef.current.state, 'discard')
              handleMicFailure(kind)
            }}
          />
        )
        break
      case 'LISTENING':
        body = (
          <ListeningScreen
            key={state.startedAt}
            source={state.source}
            presetTranscript={state.presetId ? presetTranscript(state.presetId, language) : null}
            language={language}
            speechRate={settings.speechRate}
            keepAudio={state.recordingConsent?.keepAudio ?? true}
            renewing={!!state.renewOf}
            onFinish={(capture) => dispatch({ type: 'FINISH', capture })}
            onCancel={discardSession}
            onMicFailure={handleMicFailure}
          />
        )
        break
      case 'PARSING':
        body = (
          <ParsingScreen
            capture={state.capture}
            settings={settings}
            onParsed={(outcome) => dispatch({ type: 'PARSED', outcome })}
            onRelisten={() => dispatch({ type: 'RELISTEN', at: Date.now() })}
          />
        )
        break
      case 'CHECK':
        body = (
          <CheckScreen
            review={state}
            onEdit={handleEdit}
            onSettlementLater={(on) => dispatch({ type: 'SETTLEMENT_LATER', on })}
            onChooseAmount={(value) => dispatch({ type: 'CHOOSE_AMOUNT', value })}
            onProceed={() => dispatch({ type: 'PROCEED' })}
            onDiscard={discardSession}
          />
        )
        break
      case 'AGREE':
        body = (
          <AgreeScreen
            review={state}
            consent={state.consent}
            onConsent={(party, record) =>
              dispatch({ type: 'CONSENT', party, record, at: Date.now(), undoMs: settings.moreTime ? SEAL_UNDO_MS * 2 : SEAL_UNDO_MS })
            }
            onLog={(entry) => dispatch({ type: 'LOG', entry })}
            onRevoke={(party) => dispatch({ type: 'REVOKE', party })}
            onBackToCheck={() => dispatch({ type: 'BACK_TO_CHECK' })}
            onDiscard={discardSession}
            onMicFailure={(kind) =>
              dispatch({
                type: 'NOTIFY',
                notice: {
                  tone: 'warning',
                  title: t('voiceUnavailable', language),
                  body: '',
                  titleKey: 'voiceUnavailable',
                  bodyKey: kind === 'denied' ? 'micBlockedBody' : kind === 'unsupported' ? 'micUnsupportedBody' : 'micErrorBody',
                },
              })
            }
          />
        )
        break
      case 'SEALING':
        body = <SealingScreen sealAt={state.sealAt} saving={!!state.saving} practice={state.source === 'demo'} onUndo={() => dispatch({ type: 'UNDO_SEAL' })} />
        break
      case 'CONFIRMED':
        body = (
          <ConfirmedScreen
            key={state.pact.id}
            pact={state.pact}
            fresh={state.fresh}
            practice={state.practice}
            meta={meta[state.pact.id]}
            replacedBy={replacedBy}
            onCopySent={(via) => markCopySent(state.pact.id, via)}
            onNext={() => startMic()}
            onHome={() => {
              goHome()
              setView(returnTo)
              setReturnTo('session')
            }}
            onStartReal={() => startMic()}
            onRenew={() => startMic(state.pact)}
            onDelete={() => deleteOne(state.pact)}
            onHisaab={state.practice || !pacts.some((p) => p.id === state.pact.id) ? undefined : () => openHisaab(state.pact)}
          />
        )
        break
    }
  }

  return (
    <LanguageContext.Provider value={language}>
      <PrefsContext.Provider value={prefs}>
        <div
          aria-hidden
          className="pointer-events-none fixed inset-x-0 top-0 z-40 h-[var(--safe-area-inset-top,env(safe-area-inset-top))] bg-[#f6f0e4]"
        />
        <div className={`sheet mx-auto flex min-h-dvh w-full max-w-[460px] flex-col gap-4 px-4 ${showNav ? '' : 'pb-[max(1.5rem,var(--safe-area-inset-bottom,env(safe-area-inset-bottom)))]'}`}>
          {/* Sunnu lives in this bar on every screen (a hero screen draws him large and he steps out of the bar). */}
          <header className="no-print sticky top-[var(--safe-area-inset-top,env(safe-area-inset-top))] z-20 -mx-4 flex items-center gap-2 border-b-2 border-slate-50 bg-slate-900 px-4 py-2">
            <button
              type="button"
              onClick={() => (inSession ? setBackConfirm(true) : goHome())}
              disabled={busy || gated}
              className="flex min-h-14 min-w-0 shrink grow items-center gap-2 text-left"
              aria-label={`Zubaan — ${t('home', language)}`}
            >
              <SunnuLive slot="header" />
              <span className="display text-3xl leading-none text-amber-400">Zubaan</span>
            </button>
            {!gated && (
              <>
                <TuningDialButton onOpen={() => setLanguageOpen(true)} disabled={inSession} />
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  disabled={busy}
                  className="flex min-h-12 items-center gap-2 rounded-xl border-2 border-slate-50 px-3 text-slate-50 disabled:opacity-40"
                >
                  <Settings className="size-5" aria-hidden />
                  {/* Icon only on narrow phones, so the header stays one row. */}
                  <span className="sr-only min-[420px]:not-sr-only">
                    <Txt k="settings" />
                  </span>
                </button>
              </>
            )}
          </header>

          {notice && <NoticeBanner notice={notice} onDismiss={() => dispatch({ type: 'DISMISS_NOTICE' })} />}

          <main className="flex-1">
            <ErrorBoundary key={`${state.status}:${view}`} onHome={goHome}>
              <Suspense fallback={<p className="py-10 text-center text-lg" role="status">…</p>}>{body}</Suspense>
            </ErrorBoundary>
          </main>
          {showNav && (
            <BottomNav
              current={navTab}
              onGo={(tab) => {
                if (tab === 'home') goHome()
                else {
                  dispatch({ type: 'RESET' })
                  setView(tab === 'check' ? 'verify' : tab)
                }
              }}
            />
          )}
        </div>

        <Announcer message={announcement.screen === screenKey ? announcement.text : ''} />

        {settingsOpen && (
          <Suspense fallback={null}>
          <SettingsModal
            settings={settings}
            pactCount={pacts.length}
            onSave={updateSettings}
            onClearAll={clearAll}
            onRestored={() => {
              setPacts(loadPacts())
              setMeta(loadMeta())
              setLedger(loadLedger())
            }}
            onVoiceTest={() => {
              setSettingsOpen(false)
              setView('voicetest')
            }}
            onClose={() => setSettingsOpen(false)}
          />
          </Suspense>
        )}

        {languageOpen && <TuningSheet onPick={(l) => updateSettings({ language: l })} onClose={() => setLanguageOpen(false)} />}

        {backConfirm && (
          <ConfirmDialog
            title={t('discardTitle', language)}
            body={t('discardBody', language)}
            confirmLabel={t('discardYes', language)}
            cancelLabel={t('discardNo', language)}
            onConfirm={() => {
              discardSession()
              setView('session')
            }}
            onCancel={() => setBackConfirm(false)}
          />
        )}
      </PrefsContext.Provider>
    </LanguageContext.Provider>
  )
}
