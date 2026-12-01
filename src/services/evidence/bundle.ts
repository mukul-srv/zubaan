import type { LedgerEntry, SealedPact } from '../../types/pact'
import { sha256Hex, verifyPact } from '../certificate/seal'
import { verifyCustody, type CustodyEntry } from '../custody/custody'
import { chainHead, verifyChain } from '../ledger/chain'
import { computeHisaab } from '../ledger/derive'
import { encodeReceipt, payloadOf } from '../receipt/code'
import { verifySignature } from '../receipt/signing'
import { buildZip, type ZipFile } from './zip'

/**
 * Evidence pack: one .zip a worker, a union, a lawyer or a labour officer can keep and check without Zubaan.
 * Every file is stored unchanged and listed in SHA256SUMS, so `sha256sum -c SHA256SUMS` re-checks the whole folder.
 * SECTION-63-HASHES.txt lists the hash values the certificate under Section 63(4) of the Bharatiya Sakshya
 * Adhiniyam, 2023 asks for; it is a helper for filling that certificate, not the certificate itself.
 */
export interface EvidenceClip {
  /** Where a clip came from, e.g. consent-to-record-worker. */
  role: string
  clipId: string
  /** Digest sealed into the agreement or the hisaab row when the clip was made. */
  recorded: string | null
}

export function evidenceClips(pact: SealedPact, chain: readonly LedgerEntry[]): EvidenceClip[] {
  const out: EvidenceClip[] = []
  const add = (role: string, clipId: string | null | undefined, recorded: string | null | undefined) => {
    if (clipId) out.push({ role, clipId, recorded: recorded ?? null })
  }
  add('conversation', pact.recordingId, pact.audioDigest)
  add('consent-to-record-worker', pact.recordingConsent?.worker.clipId, pact.recordingConsent?.worker.clipDigest)
  add('consent-to-record-employer', pact.recordingConsent?.employer.clipId, pact.recordingConsent?.employer.clipDigest)
  add('agreed-worker', pact.consent.worker.voice?.clipId, pact.consent.worker.voice?.clipDigest)
  add('agreed-employer', pact.consent.employer.voice?.clipId, pact.consent.employer.voice?.clipDigest)
  for (const row of chain) add(`hisaab-${String(row.seq).padStart(3, '0')}-${row.confirmedBy?.party ?? 'party'}`, row.confirmedBy?.clipId, row.confirmedBy?.clipDigest)
  return out
}

function extensionOf(type: string): string {
  if (type.includes('webm')) return 'webm'
  if (type.includes('ogg')) return 'ogg'
  if (type.includes('mp4') || type.includes('aac') || type.includes('m4a')) return 'm4a'
  if (type.includes('wav')) return 'wav'
  if (type.includes('mpeg')) return 'mp3'
  return 'audio'
}

export interface EvidenceResult {
  bytes: Uint8Array<ArrayBuffer>
  fileName: string
  /** SHA-256 of the SHA256SUMS file: one value that pins every file in the pack (recorded in the custody trail). */
  sumsDigest: string
  files: { name: string; sha256: string }[]
  audio: { role: string; status: 'match' | 'mismatch' | 'missing' | 'unsealed' }[]
}

export interface EvidenceInput {
  pact: SealedPact
  chain: readonly LedgerEntry[]
  custody: readonly CustodyEntry[]
  sample?: boolean
  getBlob: (id: string) => Promise<Blob | null>
  now?: Date
  /** Browser / phone description written into the hash sheet (the "device" the record was produced on). */
  device?: string
}

const enc = new TextEncoder()
const text = (s: string) => enc.encode(s.replace(/\n/g, '\r\n'))
const json = (v: unknown) => enc.encode(JSON.stringify(v, null, 2))

export async function buildEvidencePack(input: EvidenceInput): Promise<EvidenceResult> {
  const { pact, chain, custody } = input
  const now = input.now ?? new Date()
  const files: ZipFile[] = []
  const code = await encodeReceipt(pact)

  files.push({ name: 'receipt.json', data: json({ ...payloadOf(pact), receiptCode: code }) })
  files.push({ name: 'receipt-code.txt', data: text(`${code}\n`) })
  files.push({ name: 'hisaab.json', data: json(chain) })
  files.push({ name: 'custody.json', data: json(custody) })

  const audio: EvidenceResult['audio'] = []
  for (const clip of evidenceClips(pact, chain)) {
    const blob = await input.getBlob(clip.clipId).catch(() => null)
    if (!blob) {
      audio.push({ role: clip.role, status: 'missing' })
      continue
    }
    const data = new Uint8Array(await blob.arrayBuffer())
    const actual = await sha256Hex(data.buffer)
    audio.push({ role: clip.role, status: !clip.recorded ? 'unsealed' : actual === clip.recorded ? 'match' : 'mismatch' })
    files.push({ name: `audio/${clip.role}.${extensionOf(blob.type)}`, data })
  }

  // What Zubaan itself checked when the pack was made.
  const sealed = await verifyPact(pact, null)
  const signed = pact.signature ? await verifySignature(pact.fingerprint, pact.signature) : null
  const chainCheck = await verifyChain(pact.fingerprint, chain)
  const custodyCheck = await verifyCustody(pact.fingerprint, custody)
  const h = computeHisaab(pact, chain)
  const checks = [
    `Zubaan evidence pack — agreement ${pact.id}`,
    `Made: ${now.toISOString()}${input.sample ? '  (SAMPLE DATA — not a real agreement)' : ''}`,
    '',
    `Agreement fingerprint (SHA-256 of the sealed terms): ${pact.fingerprint}`,
    `  terms unchanged since sealing: ${sealed === 'tampered' ? 'NO — the terms were changed' : 'yes'}`,
    `  phone signature: ${signed === null ? 'none (older or key-less phone)' : signed ? `valid, phone key ${pact.signature!.keyId}` : 'INVALID'}`,
    `Hisaab (account): ${chain.length} rows, ${chainCheck.ok ? 'chain intact' : `chain broken at row ${chainCheck.problem?.seq}`}; head ${chainHead(pact.fingerprint, chain)}`,
    `  earned ₹${h.earned}, paid ₹${h.paid} (advances ₹${h.advances}), balance ₹${h.balance} (positive = owed to the worker)`,
    `Custody trail: ${custody.length} events, ${custodyCheck.ok ? 'intact' : `broken at event ${custodyCheck.brokenAt}`}${custodyCheck.clockBack.length ? `; clock moved back at event(s) ${custodyCheck.clockBack.join(', ')}` : ''}`,
    '',
    'Recordings (digest sealed at the time vs the file in this pack):',
    ...(audio.length ? audio.map((a) => `  ${a.role}: ${a.status}`) : ['  none kept']),
    '',
    'Limits: Zubaan shows that these files were not changed after sealing and which phone key signed them.',
    'It does not prove who owned the phone, and the phone clock can be set by its owner.',
  ].join('\n')
  files.push({ name: 'CHECKS.txt', data: text(`${checks}\n`) })

  const hashOf = async (f: ZipFile) => sha256Hex(f.data.buffer.slice(f.data.byteOffset, f.data.byteOffset + f.data.byteLength) as ArrayBuffer)
  const listed: { name: string; sha256: string }[] = []
  for (const f of files) listed.push({ name: f.name, sha256: await hashOf(f) })

  const section63 = [
    'HASH VALUES FOR THE CERTIFICATE UNDER SECTION 63(4), BHARATIYA SAKSHYA ADHINIYAM, 2023',
    '(Helper sheet made by Zubaan. It is not the certificate and not legal advice. Part A is filled and signed by the',
    'person producing the record; Part B by an expert. Copy the values below into the certificate.)',
    '',
    `Electronic record: Zubaan agreement ${pact.id} and its account, produced on ${input.device ?? 'a phone browser'}`,
    `Agreement sealed: ${pact.createdAt}   Pack made: ${now.toISOString()}`,
    'Hash algorithm: SHA-256',
    '',
    `Sealed agreement fingerprint: ${pact.fingerprint}`,
    ...(pact.audioDigest ? [`Conversation recording (as sealed): ${pact.audioDigest}`] : []),
    `Account chain head: ${chainHead(pact.fingerprint, chain)}`,
    '',
    'Files in this pack:',
    ...listed.map((f) => `  ${f.sha256}  ${f.name}`),
    '',
    'Name of the person producing the record: ______________________________',
    'Relationship to the device / record: _________________________________',
    'Date: ______________   Signature: ______________________',
  ].join('\n')
  const s63: ZipFile = { name: 'SECTION-63-HASHES.txt', data: text(`${section63}\n`) }
  files.push(s63)
  listed.push({ name: s63.name, sha256: await hashOf(s63) })

  const readme = [
    `ZUBAAN EVIDENCE PACK — ${pact.id}`,
    '',
    'receipt.json         the sealed agreement (terms, who agreed and how, fingerprint, phone signature)',
    'receipt-code.txt     the same receipt as a ZB1 code; paste it into Zubaan > Check to verify it',
    'hisaab.json          every account row, each linked to the one before and signed',
    'custody.json         what happened to this proof after sealing (shared, printed, backed up), also chained',
    'audio/               the recordings kept on the phone: consent to record, each "yes", account confirmations',
    'CHECKS.txt           what Zubaan verified when this pack was made',
    'SECTION-63-HASHES.txt hash values for the Section 63(4) BSA certificate',
    'SHA256SUMS           checksum of every file above',
    '',
    'To check nothing was changed after this pack was made, unzip it and run:',
    '  sha256sum -c SHA256SUMS            (Linux, macOS: shasum -a 256 -c SHA256SUMS)',
    '  Get-FileHash -Algorithm SHA256 <file>   (Windows PowerShell, compare by hand)',
  ].join('\n')
  const readmeFile: ZipFile = { name: 'README.txt', data: text(`${readme}\n`) }
  files.unshift(readmeFile)
  listed.unshift({ name: readmeFile.name, sha256: await hashOf(readmeFile) })

  // sha256sum format: "<hex>  <name>", LF line endings.
  const sums = enc.encode(listed.map((f) => `${f.sha256}  ${f.name}`).join('\n') + '\n')
  files.push({ name: 'SHA256SUMS', data: sums })
  const sumsDigest = await sha256Hex(sums.buffer)

  return { bytes: buildZip(files, now), fileName: `Zubaan-${pact.id}-evidence.zip`, sumsDigest, files: listed, audio }
}
