import type { LedgerEntry, SealedPact } from '../../types/pact'
import { verifyChain, type ChainCheck } from '../ledger/chain'
import { fingerprintPayload, sha256Hex } from '../certificate/seal'
import { verifySignature } from './signing'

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
  signature?: SealedPact['signature']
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

export function payloadOf(pact: SealedPact): ReceiptPayload {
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
    signature: pact.signature,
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

const isStr = (v: unknown): v is string => typeof v === 'string'
const isStrOrNull = (v: unknown) => v === null || typeof v === 'string'
const isConsent = (v: unknown) => isObject(v) && isStr(v.method) && isStr(v.at) && (v.voice === undefined || isObject(v.voice))

/** Every field a screen reads is checked, so a hand-made or truncated code is "invalid", never a crash. */
function looksLikePayload(v: unknown): v is ReceiptPayload {
  if (!isObject(v)) return false
  const c = v.contract
  const consent = v.consent
  return (
    isStr(v.id) &&
    isStr(v.createdAt) &&
    !Number.isNaN(Date.parse(v.createdAt)) &&
    isStr(v.fingerprint) &&
    /^[0-9a-f]{64}$/.test(v.fingerprint) &&
    isStr(v.language) &&
    isStr(v.source) &&
    isObject(c) &&
    isStr(c.trade) &&
    typeof c.rate_amount === 'number' &&
    Number.isFinite(c.rate_amount) &&
    ['per_day', 'per_month', 'fixed_job'].includes(c.rate_unit as string) &&
    isStr(c.duration) &&
    Array.isArray(c.perks) &&
    c.perks.every(isStr) &&
    isStrOrNull(c.settlement_day) &&
    isStrOrNull(c.worker_name) &&
    isStrOrNull(c.employer_name) &&
    isStr(c.raw_transcript) &&
    isObject(consent) &&
    isConsent(consent.worker) &&
    isConsent(consent.employer) &&
    (v.signature === undefined || (isObject(v.signature) && isStr(v.signature.value) && isStr(v.signature.keyId) && isObject(v.signature.publicKey))) &&
    (v.history === undefined || Array.isArray(v.history))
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
  | {
      status: 'intact' | 'altered'
      payload: ReceiptPayload
      local: 'same' | 'different' | 'not-found'
      /** valid = signed by the phone with keyId; missing = old/unsigned receipt (only internally consistent). */
      signed: 'valid' | 'missing'
      keyId: string | null
      /** This phone holds a different receipt with the same id signed by the same phone: both are evidence. */
      sameSignerConflict: boolean
    }

/**
 * "intact" = the terms hash to the fingerprint AND, when signed, the signature over that fingerprint is valid.
 * An invalid signature counts as altered. Unsigned receipts can only be internally consistent, and the UI says so.
 */
export async function checkReceipt(text: string, localPacts: SealedPact[]): Promise<ReceiptCheck> {
  let payload: ReceiptPayload
  try {
    payload = await decodeReceipt(text)
  } catch {
    return { status: 'invalid' }
  }
  return checkPayload(payload, localPacts)
}

async function checkPayload(payload: ReceiptPayload, localPacts: SealedPact[]): Promise<ReceiptCheck> {
  let status: 'intact' | 'altered'
  try {
    status = (await sha256Hex(fingerprintPayload(payload))) === payload.fingerprint ? 'intact' : 'altered'
  } catch {
    return { status: 'invalid' }
  }
  if (payload.signature && !(await verifySignature(payload.fingerprint, payload.signature))) status = 'altered'
  const mine = localPacts.find((p) => p.id === payload.id)
  const local = !mine ? 'not-found' : mine.fingerprint === payload.fingerprint ? 'same' : 'different'
  const sameSignerConflict =
    local === 'different' && !!mine?.signature && !!payload.signature && mine.signature.keyId === payload.signature.keyId
  return {
    status,
    payload,
    local,
    signed: payload.signature ? 'valid' : 'missing',
    keyId: payload.signature?.keyId ?? null,
    sameSignerConflict,
  }
}

const STATEMENT = 'ZBH1.'
const STATEMENT_TOKEN = /ZBH1\.[A-Za-z0-9_-]+/

/** An account statement: the agreement's receipt plus every hisaab row, so the whole chain can be re-walked. */
export interface StatementPayload {
  v: 1
  receipt: ReceiptPayload
  rows: LedgerEntry[]
}

export async function encodeStatement(pact: SealedPact, rows: LedgerEntry[]): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify({ v: 1, receipt: payloadOf(pact), rows } satisfies StatementPayload))
  if (typeof CompressionStream === 'undefined') throw new ReceiptCodeError()
  return STATEMENT + toBase64Url(await pipe(json, new CompressionStream('deflate-raw')))
}

export function hasStatementCode(text: string): boolean {
  return STATEMENT_TOKEN.test(text ?? '')
}

const looksLikeRow = (r: unknown): r is LedgerEntry =>
  isObject(r) && isStr(r.id) && isStr(r.hash) && isStr(r.prevHash) && typeof r.seq === 'number' && isStr(r.kind) && isStr(r.day)

export type StatementCheck =
  | { status: 'invalid' }
  | { status: 'checked'; receipt: Exclude<ReceiptCheck, { status: 'invalid' }>; rows: LedgerEntry[]; chain: ChainCheck; local: 'same' | 'longer-here' | 'differs' | 'not-found' }

/** Checks a statement: the receipt (fingerprint + signature) and every row of the chain anchored to it. */
export async function checkStatement(text: string, localPacts: SealedPact[], localLedger: Record<string, LedgerEntry[]>): Promise<StatementCheck> {
  const token = STATEMENT_TOKEN.exec(text ?? '')?.[0]
  if (!token || typeof DecompressionStream === 'undefined') return { status: 'invalid' }
  let parsed: unknown
  try {
    const bytes = await pipe(fromBase64Url(token.slice(STATEMENT.length)), new DecompressionStream('deflate-raw'))
    parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch {
    return { status: 'invalid' }
  }
  if (!isObject(parsed) || parsed.v !== 1 || !looksLikePayload(parsed.receipt) || !Array.isArray(parsed.rows) || !parsed.rows.every(looksLikeRow)) {
    return { status: 'invalid' }
  }
  const receipt = await checkPayload(parsed.receipt, localPacts)
  if (receipt.status === 'invalid') return { status: 'invalid' }
  const rows = parsed.rows as LedgerEntry[]
  const chain = await verifyChain(parsed.receipt.fingerprint, rows)
  const mine = localLedger[parsed.receipt.id]
  let local: 'same' | 'longer-here' | 'differs' | 'not-found' = 'not-found'
  if (mine) {
    const prefix = rows.every((r, i) => mine[i]?.hash === r.hash)
    local = prefix ? (mine.length === rows.length ? 'same' : 'longer-here') : 'differs'
  }
  return { status: 'checked', receipt, rows, chain, local }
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
  // Loaded on first use: most screens never draw a QR code.
  const { default: QRCode } = await import('qrcode')
  try {
    return await QRCode.toDataURL(code, opts)
  } catch {
    const payload = await decodeReceipt(code)
    return QRCode.toDataURL(`${payload.id} ${shortCode(payload.fingerprint)}`, opts)
  }
}

/**
 * Public address of the app, for links the other party can open: VITE_PUBLIC_URL when configured, else the
 * current address if it is a real public http(s) site. Null inside the native app or on localhost.
 */
export function publicBaseUrl(): string | null {
  const configured = import.meta.env?.VITE_PUBLIC_URL?.trim()
  if (configured) return configured.replace(/\/+$/, '') + '/'
  if (typeof location === 'undefined') return null
  const local = /^(localhost|127\.|10\.|192\.168\.|\[::1\])/.test(location.hostname)
  return location.protocol.startsWith('http') && !local ? `${location.origin}${location.pathname}` : null
}

/** Tap-to-verify link for a receipt, or null when the app has no public address yet. */
export function receiptLink(code: string): string | null {
  const base = publicBaseUrl()
  return base ? `${base}#verify=${code}` : null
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
