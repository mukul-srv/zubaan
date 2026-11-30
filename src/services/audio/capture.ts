export type MicErrorKind = 'denied' | 'unsupported' | 'error'

export class MicError extends Error {
  readonly kind: MicErrorKind

  constructor(kind: MicErrorKind, message: string) {
    super(message)
    this.kind = kind
  }
}

export interface CaptureOutput {
  blob: Blob | null
  peaks: number[]
  durationMs: number
}

const PEAK_INTERVAL_MS = 100

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined
  const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
  return candidates.find((type) => MediaRecorder.isTypeSupported(type))
}

/**
 * Owns the microphone stream: records audio with MediaRecorder and exposes
 * an AnalyserNode for live visualisation plus a coarse loudness envelope.
 */
export class AudioCapture {
  private stream: MediaStream | null = null
  private context: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private recorder: MediaRecorder | null = null
  private chunks: Blob[] = []
  private peaks: number[] = []
  private peakTimer: ReturnType<typeof setInterval> | null = null
  private startedAt = 0
  private timeBuffer: Uint8Array<ArrayBuffer> = new Uint8Array(0)

  static isSupported(): boolean {
    return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
  }

  async start(): Promise<void> {
    if (!AudioCapture.isSupported()) throw new MicError('unsupported', 'getUserMedia unavailable')
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
    } catch (error) {
      const name = error instanceof DOMException ? error.name : ''
      if (name === 'NotAllowedError' || name === 'SecurityError') throw new MicError('denied', 'Microphone permission denied')
      if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'NotSupportedError') throw new MicError('unsupported', 'No microphone found')
      throw new MicError('error', error instanceof Error ? error.message : 'Microphone failed')
    }

    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (Ctx) {
      this.context = new Ctx()
      const source = this.context.createMediaStreamSource(this.stream)
      this.analyser = this.context.createAnalyser()
      this.analyser.fftSize = 256
      this.analyser.smoothingTimeConstant = 0.75
      source.connect(this.analyser)
      this.timeBuffer = new Uint8Array(this.analyser.fftSize)
      if (this.context.state === 'suspended') await this.context.resume().catch(() => undefined)
    }

    if (typeof MediaRecorder !== 'undefined') {
      const mimeType = pickMimeType()
      this.recorder = new MediaRecorder(this.stream, mimeType ? { mimeType } : undefined)
      this.chunks = []
      this.recorder.ondataavailable = (event) => {
        if (event.data.size > 0) this.chunks.push(event.data)
      }
      this.recorder.start(1000)
    }

    this.startedAt = performance.now()
    this.peaks = []
    this.peakTimer = setInterval(() => this.peaks.push(this.level()), PEAK_INTERVAL_MS)
  }

  getAnalyser(): AnalyserNode | null {
    return this.analyser
  }

  /** RMS loudness in [0, 1]. */
  level(): number {
    if (!this.analyser) return 0
    this.analyser.getByteTimeDomainData(this.timeBuffer)
    let sum = 0
    for (const v of this.timeBuffer) {
      const centered = (v - 128) / 128
      sum += centered * centered
    }
    return Math.min(1, Math.sqrt(sum / this.timeBuffer.length) * 3)
  }

  async stop(): Promise<CaptureOutput> {
    if (this.peakTimer) clearInterval(this.peakTimer)
    this.peakTimer = null
    const durationMs = this.startedAt ? Math.round(performance.now() - this.startedAt) : 0

    let blob: Blob | null = null
    const recorder = this.recorder
    if (recorder && recorder.state !== 'inactive') {
      blob = await new Promise<Blob | null>((resolve) => {
        recorder.onstop = () => resolve(this.chunks.length ? new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' }) : null)
        recorder.stop()
      })
    }

    this.stream?.getTracks().forEach((track) => track.stop())
    await this.context?.close().catch(() => undefined)
    this.stream = null
    this.context = null
    this.analyser = null
    this.recorder = null
    return { blob, peaks: downsample(this.peaks, 96), durationMs }
  }
}

export function downsample(values: number[], target: number): number[] {
  if (values.length === 0) return []
  if (values.length <= target) return values.map((v) => Math.round(v * 1000) / 1000)
  const bucket = values.length / target
  const out: number[] = []
  for (let i = 0; i < target; i++) {
    const slice = values.slice(Math.floor(i * bucket), Math.floor((i + 1) * bucket))
    out.push(Math.round(Math.max(...slice) * 1000) / 1000)
  }
  return out
}

/** Deterministic pseudo-envelope for demo transcripts, derived from word lengths. */
export function syntheticPeaks(transcript: string, target = 96): number[] {
  const words = transcript.split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const raw = words.map((w, i) => 0.25 + ((w.length * 37 + i * 11) % 60) / 100)
  return downsample(raw, target)
}
