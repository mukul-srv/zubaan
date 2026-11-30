import { BadgeCheck, Download, FileJson, Pause, Play, Plus, Share2, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Bi } from '../components/Bi'
import { Button } from '../components/Button'
import { synthesisLang } from '../i18n/languages'
import { useLanguage } from '../i18n/LanguageContext'
import { renderCertificate } from '../services/certificate/render'
import { verifyPact, type VerifyResult } from '../services/certificate/seal'
import { shareCertificate, shareText } from '../services/share/platform'
import { cancelSpeech, speak } from '../services/speech/synthesis'
import { getRecording } from '../services/storage/audioStore'
import type { SealedPact } from '../types/pact'

interface ConfirmedScreenProps {
  pact: SealedPact
  fresh: boolean
  speechRate: number
  onNew: () => void
}

const VERIFY_TEXT: Record<VerifyResult, { ok: boolean; text: string }> = {
  valid: { ok: true, text: 'Fingerprint sahi hai — koi badlaav nahi / Verified, untampered' },
  tampered: { ok: false, text: 'Fingerprint mel nahi kha raha — record badla gaya hai / Record was modified' },
  'audio-missing': { ok: false, text: 'Recording is device par nahi mili / Recording not found on this device' },
  'audio-mismatch': { ok: false, text: 'Recording badli gayi hai / Audio does not match the seal' },
}

export function ConfirmedScreen({ pact, fresh, speechRate, onNew }: ConfirmedScreenProps) {
  const language = useLanguage()
  const [verify, setVerify] = useState<VerifyResult | null>(null)
  const [recording, setRecording] = useState<Blob | null>(null)
  const [playing, setPlaying] = useState(false)
  const [busy, setBusy] = useState<'download' | 'share' | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const certificateUrl = useMemo(() => renderCertificate(pact).toDataURL('image/png'), [pact])
  const audioUrl = useMemo(() => (recording ? URL.createObjectURL(recording) : null), [recording])

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const blob = pact.recordingId ? await getRecording(pact.recordingId) : null
      if (cancelled) return
      setRecording(blob)
      setVerify(await verifyPact(pact, blob))
    })()
    return () => {
      cancelled = true
    }
  }, [pact])

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl)
    }
  }, [audioUrl])

  useEffect(() => () => cancelSpeech(), [])

  const togglePlayback = async () => {
    if (playing) {
      audioRef.current?.pause()
      cancelSpeech()
      setPlaying(false)
      return
    }
    setPlaying(true)
    if (audioUrl && audioRef.current) {
      audioRef.current.currentTime = 0
      await audioRef.current.play().catch(() => setPlaying(false))
      return
    }
    await speak(pact.contract.raw_transcript, { lang: synthesisLang(pact.language), rate: speechRate })
    setPlaying(false)
  }

  const run = async (kind: 'download' | 'share', action: () => Promise<void>) => {
    setBusy(kind)
    setActionError(null)
    try {
      await action()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Action failed')
    } finally {
      setBusy(null)
    }
  }

  const verdict = verify ? VERIFY_TEXT[verify] : null

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col items-center gap-2 pt-2 text-center">
        <div className={`grid size-24 place-items-center rounded-full bg-emerald-500 text-slate-950 ${fresh ? 'stamp-in' : ''}`}>
          <BadgeCheck className="size-14" aria-hidden />
        </div>
        <Bi k="confirmed" stacked className="text-3xl font-black text-emerald-300" />
        <p className="font-mono text-2xl font-bold text-amber-300">#{pact.id}</p>
      </section>

      {verdict && (
        <p
          role="status"
          className={`flex items-center gap-2 rounded-2xl p-3 text-base font-semibold ${verdict.ok ? 'bg-emerald-500/15 text-emerald-200' : 'bg-rose-500/15 text-rose-200'}`}
        >
          {verdict.ok ? <ShieldCheck className="size-6 shrink-0" aria-hidden /> : <ShieldAlert className="size-6 shrink-0" aria-hidden />}
          {verdict.text}
        </p>
      )}

      <img
        src={certificateUrl}
        alt={`Zubaan certificate ${pact.id}: ${pact.contract.trade}, ₹${pact.contract.rate_amount}`}
        className="w-full rounded-3xl shadow-2xl shadow-black/60"
      />

      <div className="grid grid-cols-1 gap-3">
        <Button
          size="lg"
          block
          disabled={busy !== null}
          onClick={() => void run('download', () => shareCertificate(pact, 'download'))}
          icon={<Download className="size-6" />}
        >
          <Bi k="download" />
        </Button>
        <Button
          size="lg"
          block
          variant="success"
          disabled={busy !== null}
          onClick={() => void run('share', () => shareText(pact))}
          icon={<Share2 className="size-6" />}
        >
          <Bi k="whatsapp" />
        </Button>
        <Button variant="secondary" size="lg" block onClick={() => void togglePlayback()} icon={playing ? <Pause className="size-6" /> : <Play className="size-6" />}>
          {playing ? <Bi k="stopAudio" /> : <Bi k="playAudio" />}
        </Button>
        {!audioUrl && (
          <p className="text-center text-base text-slate-400">
            {pact.source === 'demo'
              ? 'Demo: awaaz synthesized hai / Demo uses a synthesized voice'
              : 'Is device par recording nahi hai — likhawat padhi jaayegi / No recording on this device — transcript will be read aloud'}
          </p>
        )}
        {audioUrl && <audio ref={audioRef} src={audioUrl} onEnded={() => setPlaying(false)} className="hidden" />}
        {actionError && (
          <p role="alert" className="rounded-2xl bg-rose-500/15 p-3 text-base text-rose-200">
            {actionError}
          </p>
        )}
      </div>

      <details className="rounded-2xl border-2 border-slate-700 bg-slate-800/40 p-4">
        <summary className="flex min-h-8 cursor-pointer items-center gap-2 text-base font-semibold text-slate-300">
          <FileJson className="size-5" aria-hidden /> Contract JSON
        </summary>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-950 p-3 text-sm leading-relaxed text-emerald-200">
          {JSON.stringify(pact.contract, null, 2)}
        </pre>
        <p className="mt-2 font-mono text-sm break-all text-slate-400">SHA-256: {pact.fingerprint}</p>
      </details>

      <Button variant="secondary" size="lg" block onClick={onNew} icon={<Plus className="size-6" />}>
        <Bi k="newPact" />
      </Button>
      <p className="text-center text-base text-slate-500">{language === 'english' ? 'Saved on this device.' : 'Is device par save hai.'}</p>
    </div>
  )
}
