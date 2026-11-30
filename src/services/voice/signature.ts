/**
 * Lightweight on-device "same voice?" signature (MFCC statistics + pitch).
 *
 * Purpose: stop one person on a shared phone from saying the other party's
 * consent. Each party records an enrolment phrase; later clips are compared to
 * both enrolments and accepted only if they sound clearly closer to their own.
 *
 * KNOWN LIMITATION: this is a classical, text-independent, utterance-level statistic (no ML model, no network).
 * Thresholds were first tuned on synthetic source-filter voices, then re-checked on real synthesized speech
 * (Windows TTS voices, 5 phrases x 3 speeds, clean and at 15 dB SNR; src/services/voice/tts-eval.test.ts):
 * 72/72 genuine attempts accepted, 0/144 impostor attempts accepted. That led to relaxing the absolute floor
 * (MATCH_MIN) in favour of the relative margin, which is what separates two enrolled people. Still NOT human
 * field data: real voices, phones and rooms (docs/ux/FIELD_TEST_PROTOCOL.md) must confirm it. It is a speed
 * bump against impersonation, not biometric-grade verification; mimicry and very similar voices can fool it.
 */

export interface VoiceSignature {
  v: 1
  vector: number[]
  voicedFrames: number
  sampleRate: number
}

export type TurnDecision = {
  status: 'match' | 'mismatch' | 'too-short'
  own: number | null
  other: number | null
}

/** Minimum voiced speech needed for a usable signature. */
export const MIN_VOICED_SECONDS = 0.35
/** Own similarity must be at least this; the margin below does the real work. (provisional) */
export const MATCH_MIN = -0.1
/** Own similarity must beat the other party's by this. (provisional) */
export const MATCH_MARGIN = 0.12
/** Enrolments with similarity above this are probably the same person. (provisional) */
export const SAME_PERSON_MAX = 0.2

const TARGET_SR = 16000
const FRAME = 400 // 25 ms at 16 kHz
const HOP = 160 // 10 ms
const NFFT = 512
const N_MEL = 26
const N_MFCC = 12
const PRE_EMPH = 0.97
const DYNAMIC_RANGE_DB = 30
const MIN_RMS = 0.004
const DITHER = 0.001
const PITCH_WIN = 320
const PITCH_MIN_HZ = 70
const PITCH_MAX_HZ = 380
const PITCH_MIN_CORR = 0.55
/** Distance at which similarity is 0. */
const DIST_HALF = 1

/* ---------------------------------------------------------------- DSP --- */

function resample(pcm: Float32Array, sr: number): Float32Array {
  if (sr === TARGET_SR) return pcm
  const ratio = sr / TARGET_SR
  const n = Math.floor(pcm.length / ratio)
  const out = new Float32Array(n)
  if (ratio > 1) {
    // area-average (crude anti-alias) when downsampling
    for (let i = 0; i < n; i++) {
      const s = i * ratio
      const e = Math.min(pcm.length, s + ratio)
      let a = Math.floor(s)
      let sum = 0
      let w = 0
      while (a < e) {
        const lo = Math.max(a, s)
        const hi = Math.min(a + 1, e)
        const f = hi - lo
        sum += pcm[a] * f
        w += f
        a++
      }
      out[i] = w > 0 ? sum / w : 0
    }
  } else {
    for (let i = 0; i < n; i++) {
      const p = i * ratio
      const k = Math.floor(p)
      const f = p - k
      out[i] = pcm[k] * (1 - f) + (pcm[Math.min(k + 1, pcm.length - 1)] ?? 0) * f
    }
  }
  return out
}

const cosT = new Float64Array(NFFT / 2)
const sinT = new Float64Array(NFFT / 2)
for (let i = 0; i < NFFT / 2; i++) {
  cosT[i] = Math.cos((2 * Math.PI * i) / NFFT)
  sinT[i] = -Math.sin((2 * Math.PI * i) / NFFT)
}
const bitrev = new Uint16Array(NFFT)
for (let i = 0, bits = Math.log2(NFFT); i < NFFT; i++) {
  let r = 0
  for (let b = 0; b < bits; b++) if (i & (1 << b)) r |= 1 << (bits - 1 - b)
  bitrev[i] = r
}

/** In-place radix-2 FFT of length NFFT. */
function fft(re: Float64Array, im: Float64Array): void {
  for (let i = 0; i < NFFT; i++) {
    const j = bitrev[i]
    if (j > i) {
      const tr = re[i]
      re[i] = re[j]
      re[j] = tr
      const ti = im[i]
      im[i] = im[j]
      im[j] = ti
    }
  }
  for (let size = 2; size <= NFFT; size <<= 1) {
    const half = size >> 1
    const step = NFFT / size
    for (let start = 0; start < NFFT; start += size) {
      for (let k = 0; k < half; k++) {
        const wr = cosT[k * step]
        const wi = sinT[k * step]
        const a = start + k
        const b = a + half
        const xr = re[b] * wr - im[b] * wi
        const xi = re[b] * wi + im[b] * wr
        re[b] = re[a] - xr
        im[b] = im[a] - xi
        re[a] += xr
        im[a] += xi
      }
    }
  }
}

const hamming = new Float64Array(FRAME)
for (let i = 0; i < FRAME; i++) hamming[i] = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (FRAME - 1))

const hz2mel = (f: number) => 2595 * Math.log10(1 + f / 700)
const mel2hz = (m: number) => 700 * (10 ** (m / 2595) - 1)

function buildMelBank(): Float64Array[] {
  const lo = hz2mel(60)
  const hi = hz2mel(4000)
  const pts: number[] = []
  for (let i = 0; i < N_MEL + 2; i++) pts.push(mel2hz(lo + ((hi - lo) * i) / (N_MEL + 1)))
  const bins = pts.map((f) => (f * NFFT) / TARGET_SR)
  const bank: Float64Array[] = []
  for (let m = 1; m <= N_MEL; m++) {
    const f = new Float64Array(NFFT / 2 + 1)
    for (let k = 0; k <= NFFT / 2; k++) {
      if (k > bins[m - 1] && k <= bins[m]) f[k] = (k - bins[m - 1]) / (bins[m] - bins[m - 1])
      else if (k > bins[m] && k < bins[m + 1]) f[k] = (bins[m + 1] - k) / (bins[m + 1] - bins[m])
    }
    bank.push(f)
  }
  return bank
}
const MEL_BANK = buildMelBank()

const DCT: Float64Array[] = []
for (let k = 1; k <= N_MFCC; k++) {
  const row = new Float64Array(N_MEL)
  for (let n = 0; n < N_MEL; n++) row[n] = Math.sqrt(2 / N_MEL) * Math.cos((Math.PI * k * (n + 0.5)) / N_MEL)
  DCT.push(row)
}

/** Median-ish F0 estimate via normalised autocorrelation; 0 = unvoiced. */
function estimateF0(x: Float64Array, start: number): number {
  const minLag = Math.floor(TARGET_SR / PITCH_MAX_HZ)
  const maxLag = Math.floor(TARGET_SR / PITCH_MIN_HZ)
  if (start + PITCH_WIN + maxLag + 1 > x.length) return 0
  let e0 = 0
  for (let i = 0; i < PITCH_WIN; i++) e0 += x[start + i] * x[start + i]
  if (e0 < 1e-12) return 0
  const r = new Float64Array(maxLag + 2)
  let best = 0
  for (let lag = minLag - 1; lag <= maxLag + 1; lag++) {
    let c = 0
    let e1 = 0
    for (let i = 0; i < PITCH_WIN; i++) {
      const b = x[start + i + lag]
      c += x[start + i] * b
      e1 += b * b
    }
    const v = c / Math.sqrt(e0 * e1 + 1e-12)
    r[lag] = v
    if (lag >= minLag && lag <= maxLag && v > best) best = v
  }
  if (best < PITCH_MIN_CORR) return 0
  // first local peak that is close to the best (avoids octave-down errors)
  for (let lag = minLag; lag <= maxLag; lag++) {
    if (r[lag] >= 0.88 * best && r[lag] >= r[lag - 1] && r[lag] >= r[lag + 1]) {
      const a = r[lag - 1]
      const b = r[lag]
      const c = r[lag + 1]
      const den = a - 2 * b + c
      const shift = den !== 0 ? (0.5 * (a - c)) / den : 0
      return TARGET_SR / (lag + Math.max(-1, Math.min(1, shift)))
    }
  }
  return 0
}

function median(a: number[]): number {
  const s = [...a].sort((p, q) => p - q)
  return s[Math.floor(s.length / 2)]
}

/* ------------------------------------------------------------- features -- */

// Fixed per-dimension scales (typical across-speaker spread), tuned on synthetic voices.
const MEAN_SCALE = [3, 2.5, 2, 1.5, 1.5, 1.2, 1.2, 1, 1, 1, 1, 1]
const STD_SCALE = [2, 1.5, 1.5, 1.2, 1.2, 1, 1, 1, 1, 1, 1, 1]
const W_MEAN = 0.5
const W_STD = 0.35
const W_F0 = 2.2

export function signatureFromPcm(pcm: Float32Array, sampleRate: number): VoiceSignature | null {
  if (!pcm.length || !(sampleRate > 0)) return null
  const x16 = Float32Array.from(resample(pcm, sampleRate))
  if (x16.length < FRAME + HOP) return null
  // Deterministic dither at about -60 dBFS: real microphones always have a noise floor, but digitally silent
  // stretches (e.g. synthesized or gated audio) would otherwise give extreme log-mel values that swamp the voice.
  let seed = 0x2545f491
  for (let i = 0; i < x16.length; i++) {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0
    x16[i] += ((seed / 0xffffffff) * 2 - 1) * DITHER
  }

  // pre-emphasis
  const x = new Float64Array(x16.length)
  for (let i = 1; i < x16.length; i++) x[i] = x16[i] - PRE_EMPH * x16[i - 1]

  const nFrames = Math.floor((x.length - FRAME) / HOP) + 1
  const energies = new Float64Array(nFrames)
  for (let f = 0; f < nFrames; f++) {
    let s = 0
    const o = f * HOP
    for (let i = 0; i < FRAME; i++) s += x16[o + i] * x16[o + i]
    energies[f] = s / FRAME
  }
  let maxE = 0
  for (let f = 0; f < nFrames; f++) if (energies[f] > maxE) maxE = energies[f]
  const thr = Math.max(MIN_RMS * MIN_RMS, maxE * 10 ** (-DYNAMIC_RANGE_DB / 10))
  const voiced: number[] = []
  for (let f = 0; f < nFrames; f++) if (energies[f] >= thr && energies[f] >= MIN_RMS * MIN_RMS) voiced.push(f)
  if (voiced.length * (HOP / TARGET_SR) < MIN_VOICED_SECONDS) return null

  const re = new Float64Array(NFFT)
  const im = new Float64Array(NFFT)
  const logMel = new Float64Array(N_MEL)
  const mfccs: Float64Array[] = []
  const f0s: number[] = []
  for (const f of voiced) {
    const o = f * HOP
    re.fill(0)
    im.fill(0)
    for (let i = 0; i < FRAME; i++) re[i] = x[o + i] * hamming[i]
    fft(re, im)
    for (let m = 0; m < N_MEL; m++) {
      const w = MEL_BANK[m]
      let s = 0
      for (let k = 0; k <= NFFT / 2; k++) if (w[k] !== 0) s += w[k] * (re[k] * re[k] + im[k] * im[k])
      logMel[m] = Math.log(s + 1e-9)
    }
    const c = new Float64Array(N_MFCC)
    for (let k = 0; k < N_MFCC; k++) {
      let s = 0
      for (let n = 0; n < N_MEL; n++) s += DCT[k][n] * logMel[n]
      c[k] = s
    }
    mfccs.push(c)
    const f0 = estimateF0(x16 as unknown as Float64Array, o)
    if (f0 > 0) f0s.push(f0)
  }

  const n = mfccs.length
  const mean = new Float64Array(N_MFCC)
  for (const c of mfccs) for (let k = 0; k < N_MFCC; k++) mean[k] += c[k] / n
  const std = new Float64Array(N_MFCC)
  for (const c of mfccs) for (let k = 0; k < N_MFCC; k++) std[k] += (c[k] - mean[k]) ** 2 / n
  for (let k = 0; k < N_MFCC; k++) std[k] = Math.sqrt(std[k])

  const vector: number[] = []
  for (let k = 0; k < N_MFCC; k++) vector.push((W_MEAN * mean[k]) / MEAN_SCALE[k])
  for (let k = 0; k < N_MFCC; k++) vector.push((W_STD * std[k]) / STD_SCALE[k])

  // pitch: needs a reasonable number of pitched frames, else neutral
  if (f0s.length >= 8) {
    const lf = f0s.map((v) => Math.log2(v / 150))
    const med = median(lf)
    const dev = median(lf.map((v) => Math.abs(v - med)))
    vector.push(W_F0 * med, W_F0 * 2 * dev)
  } else {
    vector.push(0, 0)
  }

  return { v: 1, vector, voicedFrames: n, sampleRate }
}

export async function signatureFromBlob(blob: Blob): Promise<VoiceSignature | null> {
  try {
    const g = globalThis as unknown as Record<string, unknown>
    const Ctor = (g.OfflineAudioContext ?? g.webkitOfflineAudioContext ?? g.AudioContext ?? g.webkitAudioContext) as
      | (new (...a: number[]) => BaseAudioContext)
      | undefined
    if (!Ctor) return null
    const buf = await blob.arrayBuffer()
    let ctx: BaseAudioContext
    try {
      ctx = g.OfflineAudioContext || g.webkitOfflineAudioContext ? new Ctor(1, 1, 16000) : new Ctor()
    } catch {
      ctx = new Ctor()
    }
    const audio = await ctx.decodeAudioData(buf)
    const len = audio.length
    const mono = new Float32Array(len)
    const ch = audio.numberOfChannels
    for (let c = 0; c < ch; c++) {
      const d = audio.getChannelData(c)
      for (let i = 0; i < len; i++) mono[i] += d[i] / ch
    }
    const close = (ctx as unknown as { close?: () => Promise<void> }).close
    if (typeof close === 'function') void close.call(ctx).catch(() => undefined)
    return signatureFromPcm(mono, audio.sampleRate)
  } catch {
    return null
  }
}

/** Cosine-like similarity in [-1, 1]: 1 identical, 0 at distance DIST_HALF, -1 infinitely far. */
export function similarity(a: VoiceSignature, b: VoiceSignature): number {
  const n = Math.min(a.vector.length, b.vector.length)
  let d2 = 0
  for (let i = 0; i < n; i++) d2 += (a.vector[i] - b.vector[i]) ** 2
  const d = Math.sqrt(d2)
  return 1 - (2 * d) / (d + DIST_HALF)
}

export function decideTurn(clip: VoiceSignature | null, own: VoiceSignature, other: VoiceSignature): TurnDecision {
  if (!clip) return { status: 'too-short', own: null, other: null }
  const o = similarity(clip, own)
  const t = similarity(clip, other)
  const ok = o >= MATCH_MIN && o - t >= MATCH_MARGIN
  return { status: ok ? 'match' : 'mismatch', own: o, other: t }
}

export function enrolmentsDistinct(a: VoiceSignature, b: VoiceSignature): { distinct: boolean; similarity: number } {
  const s = similarity(a, b)
  return { distinct: s < SAME_PERSON_MAX, similarity: s }
}
