import type { LedgerEntry, SealedPact } from '../../types/pact'
import { sha256Hex } from '../certificate/seal'
import { verifyCustody, type CustodyCheck, type CustodyEntry } from '../custody/custody'
import { verifyChain, type ChainCheck } from '../ledger/chain'
import { checkReceipt, type ReceiptCheck, type ReceiptPayload } from '../receipt/code'
import { readZip, type ZipFile } from './zip'

/**
 * Checks an evidence pack the way a labour officer or lawyer would, without trusting the phone that made it:
 * every file against SHA256SUMS, the receipt code against its fingerprint and phone signature, the account and
 * custody trail re-walked from that fingerprint, and every recording against the digest sealed when it was made.
 */
export interface PackCheck {
  /** The zip opened and had a checksum list and a receipt code. */
  readable: boolean
  /** Every listed file is present and matches its checksum, and nothing unlisted was added. */
  filesOk: boolean
  /** Files listed in SHA256SUMS. */
  fileCount: number
  changed: string[]
  missing: string[]
  added: string[]
  receipt: ReceiptCheck | null
  /** receipt.json is the same agreement as the signed receipt code. */
  receiptJsonMatches: boolean
  chain: ChainCheck | null
  rows: number
  custody: CustodyCheck | null
  events: number
  audio: { role: string; status: 'match' | 'mismatch' | 'unsealed' }[]
}

const dec = new TextDecoder()
const bytesHash = (b: Uint8Array) => sha256Hex(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)

function json<T>(file: ZipFile | undefined): T | null {
  if (!file) return null
  try {
    return JSON.parse(dec.decode(file.data)) as T
  } catch {
    return null
  }
}

/** The digest sealed for a recording, by its file role (see evidenceClips in bundle.ts). */
function sealedDigest(role: string, payload: ReceiptPayload, rows: LedgerEntry[]): string | null {
  if (role === 'conversation') return payload.audioDigest
  if (role === 'consent-to-record-worker') return payload.recordingConsent?.worker.clipDigest ?? null
  if (role === 'consent-to-record-employer') return payload.recordingConsent?.employer.clipDigest ?? null
  if (role === 'agreed-worker') return payload.consent.worker.voice?.clipDigest ?? null
  if (role === 'agreed-employer') return payload.consent.employer.voice?.clipDigest ?? null
  const m = /^hisaab-(\d+)-/.exec(role)
  if (m) return rows.find((r) => r.seq === Number(m[1]))?.confirmedBy?.clipDigest ?? null
  return null
}

const EMPTY: PackCheck = {
  readable: false,
  filesOk: false,
  fileCount: 0,
  changed: [],
  missing: [],
  added: [],
  receipt: null,
  receiptJsonMatches: false,
  chain: null,
  rows: 0,
  custody: null,
  events: 0,
  audio: [],
}

export async function checkEvidencePack(bytes: Uint8Array, localPacts: SealedPact[] = []): Promise<PackCheck> {
  let files: ZipFile[]
  try {
    files = readZip(bytes)
  } catch {
    return EMPTY
  }
  const byName = new Map(files.map((f) => [f.name, f]))
  const sumsFile = byName.get('SHA256SUMS')
  const codeFile = byName.get('receipt-code.txt')
  if (!sumsFile || !codeFile) return EMPTY

  const listed = new Map<string, string>()
  for (const line of dec.decode(sumsFile.data).split('\n')) {
    const m = /^([0-9a-f]{64}) {2}(.+)$/.exec(line.trim())
    if (m) listed.set(m[2], m[1])
  }
  const changed: string[] = []
  const missing: string[] = []
  for (const [name, hash] of listed) {
    const f = byName.get(name)
    if (!f) missing.push(name)
    else if ((await bytesHash(f.data)) !== hash) changed.push(name)
  }
  const added = files.map((f) => f.name).filter((n) => n !== 'SHA256SUMS' && !listed.has(n))

  const receipt = await checkReceipt(dec.decode(codeFile.data), localPacts)
  const payload = receipt.status === 'invalid' ? null : receipt.payload
  const receiptJson = json<{ fingerprint?: string }>(byName.get('receipt.json'))
  const rows = json<LedgerEntry[]>(byName.get('hisaab.json')) ?? []
  const trail = json<CustodyEntry[]>(byName.get('custody.json')) ?? []

  const audio: PackCheck['audio'] = []
  if (payload) {
    for (const f of files) {
      const m = /^audio\/(.+)\.[a-z0-9]+$/.exec(f.name)
      if (!m) continue
      const sealed = sealedDigest(m[1], payload, rows)
      audio.push({ role: m[1], status: !sealed ? 'unsealed' : (await bytesHash(f.data)) === sealed ? 'match' : 'mismatch' })
    }
  }

  return {
    readable: true,
    filesOk: !changed.length && !missing.length && !added.length,
    fileCount: listed.size,
    changed,
    missing,
    added,
    receipt,
    receiptJsonMatches: !!payload && receiptJson?.fingerprint === payload.fingerprint,
    chain: payload && Array.isArray(rows) ? await verifyChain(payload.fingerprint, rows) : null,
    rows: Array.isArray(rows) ? rows.length : 0,
    custody: payload && Array.isArray(trail) ? await verifyCustody(payload.fingerprint, trail) : null,
    events: Array.isArray(trail) ? trail.length : 0,
    audio,
  }
}
