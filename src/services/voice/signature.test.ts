// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  MATCH_MARGIN,
  decideTurn,
  enrolmentsDistinct,
  signatureFromPcm,
  similarity,
  type VoiceSignature,
} from './signature'

/* ---- deterministic synthetic voices (source-filter model) ---- */

function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s >>>= 0
    s ^= s >>> 17
    s ^= s << 5
    s >>>= 0
    return s / 4294967296
  }
}

export type Vowel = 'a' | 'i' | 'u' | 'e' | 'o'
const VOWELS: Record<Vowel, [number, number, number, number]> = {
  a: [700, 1220, 2600, 3400],
  i: [300, 2300, 3000, 3600],
  u: [350, 800, 2500, 3300],
  e: [500, 1800, 2500, 3400],
  o: [450, 1000, 2500, 3300],
}

interface Speaker {
  name: string
  f0: number
  /** vocal-tract length scaling of formants */
  scale: number
  /** speaker-specific per-formant offsets (Hz) */
  offs: [number, number, number, number]
  tilt: number
}

export const MALE_A: Speaker = { name: 'maleA', f0: 120, scale: 1.0, offs: [0, 0, 0, 0], tilt: 0.9 }
export const FEMALE: Speaker = { name: 'female', f0: 225, scale: 1.17, offs: [30, 60, 40, 0], tilt: 0.85 }
export const MALE_B: Speaker = { name: 'maleB', f0: 145, scale: 0.93, offs: [-40, 90, -80, 100], tilt: 0.93 }
export const MALE_C: Speaker = { name: 'maleC', f0: 100, scale: 1.06, offs: [40, -90, 60, -100], tilt: 0.88 }

export function synth(spk: Speaker, vowels: Vowel[], seconds: number, sr: number, seed: number, snrDb = 20): Float32Array {
  const rand = rng(seed * 7919 + 13)
  const n = Math.floor(seconds * sr)
  const out = new Float64Array(n)
  const per = n / vowels.length
  // glottal source: jittered pulse train, shaped by 2 one-pole low-passes
  const src = new Float64Array(n)
  let next = 0
  const f0Drift = 1 + (rand() - 0.5) * 0.12
  while (next < n) {
    const t = next / sr
    const f0 = spk.f0 * f0Drift * (1 + 0.08 * Math.sin(2 * Math.PI * 0.8 * t + seed) - 0.05 * (t / seconds))
    const period = (sr / f0) * (1 + (rand() - 0.5) * 0.03)
    src[Math.floor(next)] = 1
    next += period
  }
  let l1 = 0
  let l2 = 0
  const a = Math.exp((-2 * Math.PI * 1200) / sr)
  for (let i = 0; i < n; i++) {
    l1 = (1 - a) * src[i] + a * l1
    l2 = (1 - a) * l1 + a * l2
    src[i] = l2
  }
  void spk.tilt
  // time-varying formant resonators, coefficients refreshed every 5 ms
  const y1 = [0, 0, 0, 0]
  const y2 = [0, 0, 0, 0]
  const block = Math.max(1, Math.floor(sr * 0.005))
  const bw = [70, 90, 130, 200]
  let b0 = [0, 0, 0, 0]
  let a1 = [0, 0, 0, 0]
  let a2 = [0, 0, 0, 0]
  for (let i = 0; i < n; i++) {
    if (i % block === 0) {
      const pos = i / per
      const k = Math.min(vowels.length - 1, Math.floor(pos))
      const frac = Math.min(1, Math.max(0, (pos - k - 0.6) / 0.4)) // glide late in the vowel
      const v0 = VOWELS[vowels[k]]
      const v1 = VOWELS[vowels[Math.min(vowels.length - 1, k + 1)]]
      for (let f = 0; f < 4; f++) {
        const fc = Math.min(sr * 0.45, ((1 - frac) * v0[f] + frac * v1[f]) * spk.scale + spk.offs[f])
        const r = Math.exp((-Math.PI * bw[f]) / sr)
        a1[f] = 2 * r * Math.cos((2 * Math.PI * fc) / sr)
        a2[f] = -r * r
        b0[f] = 1 - r
      }
    }
    let s = src[i]
    for (let f = 0; f < 4; f++) {
      const y = b0[f] * s + a1[f] * y1[f] + a2[f] * y2[f]
      y2[f] = y1[f]
      y1[f] = y
      s = y
    }
    // syllable amplitude envelope with short pauses
    const ph = (i % per) / per
    const env = ph < 0.1 ? ph / 0.1 : ph > 0.85 ? Math.max(0.03, (1 - ph) / 0.15) : 1
    out[i] = s * env
  }
  void b0
  void a1
  void a2
  // normalise to rms 0.1 over active part, add white noise at the given SNR
  let e = 0
  for (let i = 0; i < n; i++) e += out[i] * out[i]
  const g = 0.1 / Math.sqrt(e / n + 1e-18)
  const noiseRms = 0.1 / 10 ** (snrDb / 20)
  const pcm = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const nz = (rand() + rand() + rand() + rand() - 2) * Math.sqrt(3) * noiseRms
    pcm[i] = out[i] * g + nz
  }
  return pcm
}

export const ENROL: Vowel[] = ['a', 'o', 'e', 'a', 'i', 'u', 'a']
export const YES: Vowel[] = ['a', 'a', 'e', 'a', 'o', 'u']
const YES2: Vowel[] = ['e', 'a', 'o', 'a', 'i']

const sig = (spk: Speaker, vowels: Vowel[], secs: number, sr: number, seed: number): VoiceSignature => {
  const s = signatureFromPcm(synth(spk, vowels, secs, sr, seed), sr)
  if (!s) throw new Error('no signature')
  return s
}

const SEEDS = [1, 2, 3, 4, 5, 6]
const PAIRS: [Speaker, Speaker][] = [
  [MALE_A, FEMALE],
  [MALE_A, MALE_B],
  [MALE_B, MALE_C],
  [MALE_A, MALE_C],
  [FEMALE, MALE_B],
]

describe('voice signature', { timeout: 60000 }, () => {
  it('same speaker, different utterance matches own enrolment (several seeds, both directions)', () => {
    const own: number[] = []
    const other: number[] = []
    for (const seed of SEEDS) {
      for (const [w, e] of PAIRS) {
        for (const [me, you] of [
          [w, e],
          [e, w],
        ]) {
          const enrMe = sig(me, ENROL, 3, 16000, seed)
          const enrYou = sig(you, ENROL, 3, 16000, seed + 100)
          const clip = sig(me, YES, 1.5, 16000, seed + 200)
          const d = decideTurn(clip, enrMe, enrYou)
          own.push(d.own as number)
          other.push(d.other as number)
          expect(d.status, `${me.name} vs ${you.name} seed ${seed}`).toBe('match')
        }
      }
    }
    console.log(`same: own ${Math.min(...own).toFixed(2)}..${Math.max(...own).toFixed(2)}; other ${Math.min(...other).toFixed(2)}..${Math.max(...other).toFixed(2)}`)
  })

  it('different speaker saying the reply is a mismatch, incl. the employer-says-worker-yes attack', () => {
    const gaps: number[] = []
    for (const seed of SEEDS) {
      for (const [worker, employer] of PAIRS) {
        for (const [a, b] of [
          [worker, employer],
          [employer, worker],
        ]) {
          const enrA = sig(a, ENROL, 3, 16000, seed)
          const enrB = sig(b, ENROL, 3, 16000, seed + 100)
          // b speaks, but the turn belongs to a (own = a, other = b)
          const attack = sig(b, YES2, 1.5, 16000, seed + 300)
          const d = decideTurn(attack, enrA, enrB)
          gaps.push((d.own as number) - (d.other as number))
          expect(d.status, `${b.name} faking ${a.name} seed ${seed}`).toBe('mismatch')
        }
      }
    }
    console.log(`attack gap own-other max ${Math.max(...gaps).toFixed(2)}`)
  })

  it('flags two enrolments by the same speaker as not distinct, different speakers as distinct', () => {
    const same: number[] = []
    const diff: number[] = []
    for (const seed of SEEDS) {
      for (const spk of [MALE_A, FEMALE, MALE_B, MALE_C]) {
        const r = enrolmentsDistinct(sig(spk, ENROL, 3, 16000, seed), sig(spk, ['o', 'a', 'i', 'e', 'a', 'u'], 3.2, 16000, seed + 50))
        same.push(r.similarity)
        expect(r.distinct, `${spk.name} twice`).toBe(false)
      }
      for (const [x, y] of PAIRS) {
        const r = enrolmentsDistinct(sig(x, ENROL, 3, 16000, seed), sig(y, ENROL, 3, 16000, seed + 50))
        diff.push(r.similarity)
        expect(r.distinct, `${x.name} vs ${y.name}`).toBe(true)
      }
    }
    console.log(`enrol same ${Math.min(...same).toFixed(2)}..${Math.max(...same).toFixed(2)}; diff ${Math.min(...diff).toFixed(2)}..${Math.max(...diff).toFixed(2)}`)
  })

  it('returns null / too-short for silence and tiny clips', () => {
    expect(signatureFromPcm(new Float32Array(16000), 16000)).toBeNull()
    expect(signatureFromPcm(synth(MALE_A, ['a'], 0.2, 16000, 1), 16000)).toBeNull()
    expect(signatureFromPcm(new Float32Array(0), 16000)).toBeNull()
    const own = sig(MALE_A, ENROL, 3, 16000, 1)
    const other = sig(FEMALE, ENROL, 3, 16000, 1)
    expect(decideTurn(null, own, other)).toEqual({ status: 'too-short', own: null, other: null })
  })

  it('works at 48 kHz and across mixed sample rates', () => {
    for (const seed of [1, 2, 3]) {
      const enrA = sig(MALE_A, ENROL, 3, 48000, seed)
      const enrB = sig(MALE_B, ENROL, 3, 48000, seed + 100)
      expect(decideTurn(sig(MALE_A, YES, 1.5, 48000, seed + 200), enrA, enrB).status).toBe('match')
      expect(decideTurn(sig(MALE_B, YES, 1.5, 48000, seed + 200), enrA, enrB).status).toBe('mismatch')
      // enrolled at 48k, clip at 16k
      expect(decideTurn(sig(MALE_A, YES, 1.5, 16000, seed + 200), enrA, enrB).status).toBe('match')
    }
    expect(similarity(sig(MALE_A, ENROL, 3, 48000, 1), sig(MALE_A, ENROL, 3, 48000, 1))).toBeCloseTo(1, 6)
  })

  it('is fast: 4 s at 48 kHz under 300 ms', () => {
    const pcm = synth(MALE_A, ENROL, 4, 48000, 1)
    signatureFromPcm(pcm, 48000) // warm up JIT
    const t0 = performance.now()
    const s = signatureFromPcm(pcm, 48000)
    const dt = performance.now() - t0
    expect(s).not.toBeNull()
    console.log(`4s@48k took ${dt.toFixed(0)} ms`)
    expect(dt).toBeLessThan(300)
  })

  it('margin constant is positive', () => {
    expect(MATCH_MARGIN).toBeGreaterThan(0)
  })
})
