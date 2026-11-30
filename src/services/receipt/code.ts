import QRCode from 'qrcode'
import type { SealedPact } from '../../types/pact'
import { fingerprintPayload, sha256Hex } from '../certificate/seal'

/** Everything the fingerprint covers, plus the display-only language/source and the fingerprint itself. */
export interface ReceiptPayload {
  id: string
  contract: SealedPact['contract']
  createdAt: string
  consent: SealedPact['consent']
  audioDigest: string | null
  insights?: SealedPact['insights']
  recordingConsent?: SealedPact['recordingConsent']
  replaces?: string | null
  history?: SealedPact['history']
  language: SealedPact['language']
  source: SealedPact['source']
  fingerprint: string
}

export class ReceiptCodeError extends Error {
  readonly reason: 'invalid'
  constructor(reason: 'invalid' = 'invalid') {
    super(`Receipt code is ${reason}`)
    this.name = 'ReceiptCodeError'
    this.reason = reason
  }
}

const COMPRESSED = 'ZB1.'
const PLAIN = 'ZB0.'
const TOKEN = /ZB[01]\.[A-Za-z0-9_-]+/
const MAX_INFLATED_BYTES = 1_000_000

function toBase64Url(bytes: Uint8Array): string {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string): Uint8Array {
  const b64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const writer = stream.writable.getWriter()
  void writer.write(bytes as BufferSource).catch(() => undefined)
  void writer.close().catch(() => undefined)
  const reader = stream.readable.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > MAX_INFLATED_BYTES) throw new ReceiptCodeError()
    chunks.push(value)
  }
  const out = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.length
  }
  return out
}

function payloadOf(pact: SealedPact): ReceiptPayload {
  return {
    id: pact.id,
    contract: pact.contract,
    createdAt: pact.createdAt,
    consent: pact.consent,
    audioDigest: pact.audioDigest,
    insights: pact.insights,
    recordingConsent: pact.recordingConsent,
    replaces: pact.replaces ?? undefined,
    history: pact.history?.length ? pact.history : undefined,
    language: pact.language,
    source: pact.source,
    fingerprint: pact.fingerprint,
  }
}

/** Compact URL-safe code: JSON -> deflate-raw (ZB1.) or uncompressed fallback (ZB0.) -> base64url. */
export async function encodeReceipt(pact: SealedPact): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(payloadOf(pact)))
  if (typeof CompressionStream !== 'undefined') {
    try {
      return COMPRESSED + toBase64Url(await pipe(json, new CompressionStream('deflate-raw')))
    } catch {
      // fall through to uncompressed
    }
  }
  return PLAIN + toBase64Url(json)
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function looksLikePayload(v: unknown): v is ReceiptPayload {
  if (!isObject(v)) return false
  const c = v.contract
  const consent = v.consent
  return (
    typeof v.id === 'string' &&
    typeof v.createdAt === 'string' &&
    typeof v.fingerprint === 'string' &&
    typeof v.language === 'string' &&
    typeof v.source === 'string' &&
    isObject(c) &&
    typeof c.trade === 'string' &&
    typeof c.rate_amount === 'number' &&
    isObject(consent) &&
    isObject(consent.worker) &&
    isObject(consent.employer)
  )
}

export async function decodeReceipt(code: string): Promise<ReceiptPayload> {
  const token = TOKEN.exec(code ?? '')?.[0]
  if (!token) throw new ReceiptCodeError()
  try {
    const body = fromBase64Url(token.slice(4))
    let bytes = body
    if (token.startsWith(COMPRESSED)) {
      if (typeof DecompressionStream === 'undefined') throw new ReceiptCodeError()
      bytes = await pipe(body, new DecompressionStream('deflate-raw'))
    }
    const parsed: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
    if (!looksLikePayload(parsed)) throw new ReceiptCodeError()
    return parsed
  } catch {
    throw new ReceiptCodeError()
  }
}

export type ReceiptCheck =
  | { status: 'invalid' }
  | { status: 'intact' | 'altered'; payload: ReceiptPayload; local: 'same' | 'different' | 'not-found' }

/**
 * "intact" means the terms still hash to the fingerprint in the code. The hash is unkeyed, so this proves
 * internal consistency, not who made the agreement.
 */
export async function checkReceipt(text: string, localPacts: SealedPact[]): Promise<ReceiptCheck> {
  let payload: ReceiptPayload
  try {
    payload = await decodeReceipt(text)
  } catch {
    return { status: 'invalid' }
  }
  let status: 'intact' | 'altered'
  try {
    status = (await sha256Hex(fingerprintPayload(payload))) === payload.fingerprint ? 'intact' : 'altered'
  } catch {
    return { status: 'invalid' }
  }
  const mine = localPacts.find((p) => p.id === payload.id)
  const local = !mine ? 'not-found' : mine.fingerprint === payload.fingerprint ? 'same' : 'different'
  return { status, payload, local }
}

/** First 12 hex characters, upper-cased, e.g. AB12-CD34-EF56. */
export function shortCode(fingerprint: string): string {
  const hex = fingerprint.slice(0, 12).toUpperCase()
  return hex.match(/.{1,4}/g)?.join('-') ?? hex
}

/**
 * QR for the receipt code. If the code exceeds QR capacity, falls back to a URL-free
 * `${pactId} ${shortCode}` QR (the full code still travels in the share text).
 */
export async function receiptQrDataUrl(code: string): Promise<string> {
  const opts = { errorCorrectionLevel: 'M', margin: 1 } as const
  try {
    return await QRCode.toDataURL(code, opts)
  } catch {
    const payload = await decodeReceipt(code)
    return QRCode.toDataURL(`${payload.id} ${shortCode(payload.fingerprint)}`, opts)
  }
}

export function receiptLink(code: string): string {
  if (typeof location === 'undefined') return `#verify=${code}`
  return `${location.origin}${location.pathname}#verify=${code}`
}

interface QrDetector {
  detect(image: ImageBitmap): Promise<{ rawValue: string }[]>
}
type DetectorCtor = new (opts: { formats: string[] }) => QrDetector

function detectorCtor(): DetectorCtor | null {
  return (globalThis as { BarcodeDetector?: DetectorCtor }).BarcodeDetector ?? null
}

export function canScanQr(): boolean {
  return detectorCtor() !== null && typeof createImageBitmap === 'function'
}

export async function scanQrFromImage(file: Blob): Promise<string | null> {
  const Ctor = detectorCtor()
  if (!Ctor || typeof createImageBitmap !== 'function') return null
  try {
    const bitmap = await createImageBitmap(file)
    const found = await new Ctor({ formats: ['qr_code'] }).detect(bitmap)
    bitmap.close()
    return found[0]?.rawValue ?? null
  } catch {
    return null
  }
}
