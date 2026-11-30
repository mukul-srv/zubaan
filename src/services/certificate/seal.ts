import type {
  CaptureSource,
  ConsentRecord,
  Language,
  PactContract,
  PactInsights,
  ParserEngine,
  HistoryEntry,
  RecordingConsent,
  SealedPact,
} from '../../types/pact'

export function canonicalize(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalize(v)}`).join(',')}}`
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function sha256Hex(data: string | ArrayBuffer): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data)
  return toHex(await crypto.subtle.digest('SHA-256', bytes))
}

export async function digestBlob(blob: Blob | null): Promise<string | null> {
  if (!blob) return null
  return sha256Hex(await blob.arrayBuffer())
}

export function generatePactId(now: Date, exists: (id: string) => boolean): string {
  const year = now.getFullYear()
  for (let attempt = 0; attempt < 50; attempt++) {
    const digits = crypto.getRandomValues(new Uint32Array(1))[0] % 10000
    const id = `ZBN-${year}-${String(digits).padStart(4, '0')}`
    if (!exists(id)) return id
  }
  return `ZBN-${year}-${Date.now().toString().slice(-6)}`
}

type FingerprintInput = Pick<SealedPact, 'id' | 'contract' | 'createdAt' | 'consent' | 'audioDigest' | 'insights'> &
  Partial<Pick<SealedPact, 'recordingConsent' | 'replaces' | 'history'>>

export function fingerprintPayload(input: FingerprintInput): string {
  return canonicalize({
    id: input.id,
    contract: input.contract,
    createdAt: input.createdAt,
    consent: input.consent,
    audioDigest: input.audioDigest,
    insights: input.insights,
    // Added later; undefined values are dropped by canonicalize, so older pacts still verify.
    recordingConsent: input.recordingConsent,
    replaces: input.replaces ?? undefined,
    history: input.history?.length ? input.history : undefined,
  })
}

export interface SealInput {
  contract: PactContract
  consent: { worker: ConsentRecord; employer: ConsentRecord }
  language: Language
  source: CaptureSource
  parserEngine: ParserEngine
  recordingId: string | null
  audioDigest: string | null
  peaks: number[]
  insights: PactInsights
  recordingConsent?: RecordingConsent
  replaces?: string | null
  history?: HistoryEntry[]
  now: Date
  exists: (id: string) => boolean
}

/** Freezes the agreed terms, consent records and audio digest under a SHA-256 fingerprint. */
export async function sealPact(input: SealInput): Promise<SealedPact> {
  const id = generatePactId(input.now, input.exists)
  const createdAt = input.now.toISOString()
  const fingerprint = await sha256Hex(
    fingerprintPayload({
      id,
      contract: input.contract,
      createdAt,
      consent: input.consent,
      audioDigest: input.audioDigest,
      insights: input.insights,
      recordingConsent: input.recordingConsent,
      replaces: input.replaces,
      history: input.history,
    }),
  )
  return {
    id,
    contract: input.contract,
    language: input.language,
    createdAt,
    consent: input.consent,
    source: input.source,
    parserEngine: input.parserEngine,
    recordingId: input.recordingId,
    audioDigest: input.audioDigest,
    peaks: input.peaks,
    insights: input.insights,
    recordingConsent: input.recordingConsent,
    replaces: input.replaces ?? null,
    history: input.history?.length ? input.history : undefined,
    fingerprint,
  }
}

export type VerifyResult = 'valid' | 'tampered' | 'audio-missing' | 'audio-mismatch'

/** Recomputes the fingerprint (and audio digest, when a recording exists) to detect edits. */
export async function verifyPact(pact: SealedPact, recording: Blob | null): Promise<VerifyResult> {
  const expected = await sha256Hex(fingerprintPayload(pact))
  if (expected !== pact.fingerprint) return 'tampered'
  if (pact.audioDigest) {
    if (!recording) return 'audio-missing'
    if ((await digestBlob(recording)) !== pact.audioDigest) return 'audio-mismatch'
  }
  return 'valid'
}

export function shortFingerprint(fingerprint: string): string {
  return `${fingerprint.slice(0, 8)}…${fingerprint.slice(-8)}`
}
