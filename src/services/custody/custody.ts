import { canonicalize, sha256Hex } from '../certificate/seal'
import { signFingerprint, verifySignature } from '../receipt/signing'
import type { ReceiptSignature, SealedPact } from '../../types/pact'

/**
 * Chain of custody: what happened to an agreement's proof after it was sealed — when it was sealed, when a copy
 * went to the other person and how, when papers or an evidence pack were made, when it was backed up or restored.
 *
 * Like the hisaab, it is append-only, hash-chained from the agreement's fingerprint and signed by this phone, so a
 * later reader can see the history was not rewritten. It records events, never contents: no names, amounts, phone
 * numbers or messages are stored here, only what kind of thing happened, when, how, and the hash of what left.
 */
export type CustodyEvent =
  | 'sealed' // the agreement was sealed on this phone
  | 'copy-sent' // the receipt was handed to WhatsApp / Telegram / the share sheet
  | 'statement-sent' // the hisaab statement was handed over
  | 'paper' // a printable paper was opened for printing / PDF
  | 'evidence-pack' // the evidence pack (zip) was made
  | 'backup' // included in a backup file
  | 'restored' // came onto this phone from a backup file

export interface CustodyEntry {
  pactId: string
  seq: number
  event: CustodyEvent
  at: string
  /** How it left the phone: whatsapp, telegram, share, copy, download. */
  via?: string
  /** SHA-256 of what left the phone (e.g. the evidence pack's checksum list), so the copy can be matched later. */
  digest?: string
  prevHash: string
  hash: string
  signature?: ReceiptSignature
}

/** Fields covered by an entry's hash. Frozen: adding a field here would break existing trails. */
export function custodyPayload(e: Omit<CustodyEntry, 'hash' | 'signature'>): string {
  return canonicalize({ k: 'zubaan-custody-1', pactId: e.pactId, seq: e.seq, event: e.event, at: e.at, via: e.via, digest: e.digest, prevHash: e.prevHash })
}

export async function buildCustodyEntry(
  pact: Pick<SealedPact, 'id' | 'fingerprint'>,
  trail: readonly CustodyEntry[],
  input: { event: CustodyEvent; via?: string; digest?: string },
  keys: CryptoKeyPair | null,
  now = new Date(),
): Promise<CustodyEntry> {
  const last = trail[trail.length - 1]
  const base = {
    pactId: pact.id,
    seq: (last?.seq ?? 0) + 1,
    event: input.event,
    at: now.toISOString(),
    via: input.via,
    digest: input.digest,
    prevHash: last?.hash ?? pact.fingerprint,
  }
  const entry: CustodyEntry = { ...base, hash: await sha256Hex(custodyPayload(base)) }
  if (keys) entry.signature = await signFingerprint(keys, entry.hash)
  return entry
}

export interface CustodyCheck {
  ok: boolean
  verified: number
  /** Sequence number of the first entry that does not fit, if any. */
  brokenAt: number | null
  /** Entries whose time is earlier than the entry before them: the phone's clock was moved back. */
  clockBack: number[]
}

/** Re-walks a trail from the fingerprint: hashes, links, order, signatures, and that time only moves forward. */
export async function verifyCustody(fingerprint: string, trail: readonly CustodyEntry[]): Promise<CustodyCheck> {
  let prev = fingerprint
  let prevAt = ''
  const clockBack: number[] = []
  for (let i = 0; i < trail.length; i++) {
    const e = trail[i]
    const broken = { ok: false, verified: i, brokenAt: e.seq, clockBack }
    if (e.seq !== i + 1 || e.prevHash !== prev) return broken
    if ((await sha256Hex(custodyPayload(e))) !== e.hash) return broken
    if (e.signature && !(await verifySignature(e.hash, e.signature))) return broken
    if (prevAt && e.at < prevAt) clockBack.push(e.seq)
    prev = e.hash
    prevAt = e.at
  }
  return { ok: true, verified: trail.length, brokenAt: null, clockBack }
}

// ---- storage ----

const KEY = 'zubaan.custody.v1'

export function loadCustody(): Record<string, CustodyEntry[]> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as unknown
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
    const out: Record<string, CustodyEntry[]> = {}
    for (const [id, rows] of Object.entries(v as Record<string, unknown>)) {
      if (Array.isArray(rows)) out[id] = rows.filter((r): r is CustodyEntry => typeof r?.hash === 'string' && typeof r?.seq === 'number')
    }
    return out
  } catch {
    return {}
  }
}

function saveCustody(all: Record<string, CustodyEntry[]>): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    // Storage full: the trail is a record of events, never a reason to block the event itself.
  }
}

export function custodyOf(pactId: string): CustodyEntry[] {
  return loadCustody()[pactId] ?? []
}

/** Removed with the agreement (its proof goes with it; the deletion marker stays). */
export function dropCustody(pactId: string): void {
  const all = loadCustody()
  delete all[pactId]
  saveCustody(all)
}

export function clearCustody(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // ignore
  }
}

/** Merges trails from a backup: a trail on this phone wins; agreements new to this phone bring theirs. */
export function importCustody(incoming: unknown): void {
  if (!incoming || typeof incoming !== 'object' || Array.isArray(incoming)) return
  const all = loadCustody()
  for (const [id, rows] of Object.entries(incoming as Record<string, unknown>)) {
    if (!all[id]?.length && Array.isArray(rows)) all[id] = rows.filter((r): r is CustodyEntry => typeof r?.hash === 'string')
  }
  saveCustody(all)
}

// Appends run one after another so two events at once cannot both claim the same sequence number.
let queue: Promise<unknown> = Promise.resolve()

/** Records an event for a saved agreement. Never throws: a missing trail entry must not stop a share or a print. */
export function recordCustody(
  pact: Pick<SealedPact, 'id' | 'fingerprint'>,
  input: { event: CustodyEvent; via?: string; digest?: string },
  keys: Promise<CryptoKeyPair | null>,
): Promise<CustodyEntry | null> {
  const run = queue.then(async () => {
    try {
      const trail = custodyOf(pact.id)
      const entry = await buildCustodyEntry(pact, trail, input, await keys)
      const all = loadCustody()
      all[pact.id] = [...(all[pact.id] ?? []), entry]
      saveCustody(all)
      return entry
    } catch {
      return null
    }
  })
  queue = run
  return run
}
