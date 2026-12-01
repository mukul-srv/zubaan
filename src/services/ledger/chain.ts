import { canonicalize, sha256Hex } from '../certificate/seal'
import { signFingerprint, verifySignature } from '../receipt/signing'
import type { LedgerEntry, SealedPact } from '../../types/pact'

/** Fields covered by a row's hash. Frozen: adding a field here would break every existing chain. */
export function entryPayload(entry: Omit<LedgerEntry, 'hash' | 'signature'>): string {
  return canonicalize({
    id: entry.id,
    pactId: entry.pactId,
    seq: entry.seq,
    kind: entry.kind,
    at: entry.at,
    day: entry.day,
    units: entry.units,
    amount: entry.amount,
    paymentKind: entry.paymentKind,
    voids: entry.voids,
    note: entry.note,
    source: entry.source,
    confirmedBy: entry.confirmedBy,
    prevHash: entry.prevHash,
  })
}

export type NewEntry = Omit<LedgerEntry, 'id' | 'seq' | 'pactId' | 'prevHash' | 'hash' | 'signature' | 'at'> & { at?: string }

/** Builds the next row of a pact's chain. The caller saves it; nothing here touches storage. */
export async function buildEntry(
  pact: Pick<SealedPact, 'id' | 'fingerprint'>,
  chain: readonly LedgerEntry[],
  input: NewEntry,
  keys: CryptoKeyPair | null,
  now = new Date(),
): Promise<LedgerEntry> {
  const last = chain[chain.length - 1]
  const seq = (last?.seq ?? 0) + 1
  const base = {
    ...input,
    id: `${pact.id}-${String(seq).padStart(3, '0')}`,
    pactId: pact.id,
    seq,
    at: input.at ?? now.toISOString(),
    prevHash: last?.hash ?? pact.fingerprint,
  }
  const hash = await sha256Hex(entryPayload(base))
  const entry: LedgerEntry = { ...base, hash }
  if (keys) entry.signature = await signFingerprint(keys, hash)
  return entry
}

export type ChainProblem = 'hash' | 'link' | 'order' | 'signature' | 'void-target'

export interface ChainCheck {
  ok: boolean
  /** Rows that verified, in order, before the first problem. */
  verified: number
  problem: { seq: number; kind: ChainProblem } | null
  /** Short ids of the phones that signed rows (normally one). */
  signers: string[]
  unsigned: number
  /** Rows written at an earlier time than the row before them: the phone's clock was moved back. */
  clockBack: number[]
}

/**
 * Re-walks a chain from the agreement's fingerprint: every hash recomputed, every link and sequence number
 * checked, every signature verified. Stops at the first row that does not fit.
 */
export async function verifyChain(fingerprint: string, chain: readonly LedgerEntry[]): Promise<ChainCheck> {
  let prev = fingerprint
  const signers = new Set<string>()
  const seen = new Set<string>()
  let unsigned = 0
  let prevAt = ''
  const clockBack: number[] = []
  for (let i = 0; i < chain.length; i++) {
    const row = chain[i]
    const fail = (kind: ChainProblem): ChainCheck => ({ ok: false, verified: i, problem: { seq: row.seq, kind }, signers: [...signers], unsigned, clockBack })
    if (row.seq !== i + 1) return fail('order')
    if (row.prevHash !== prev) return fail('link')
    if ((await sha256Hex(entryPayload(row))) !== row.hash) return fail('hash')
    if (row.signature) {
      if (!(await verifySignature(row.hash, row.signature))) return fail('signature')
      signers.add(row.signature.keyId)
    } else unsigned++
    if (row.kind === 'void' && (!row.voids || !seen.has(row.voids))) return fail('void-target')
    seen.add(row.id)
    if (prevAt && row.at < prevAt) clockBack.push(row.seq)
    prevAt = row.at
    prev = row.hash
  }
  return { ok: true, verified: chain.length, problem: null, signers: [...signers], unsigned, clockBack }
}

/** Head of the chain: the hash a statement or paper is anchored to. */
export function chainHead(fingerprint: string, chain: readonly LedgerEntry[]): string {
  return chain[chain.length - 1]?.hash ?? fingerprint
}
