import { clearCustody, dropCustody, importCustody, loadCustody, type CustodyEntry } from '../custody/custody'
import { LANGUAGE_IDS } from '../../i18n/languages'
import type { AppSettings, Language, LedgerEntry, LlmProvider, SealedPact, UnderstandingMode } from '../../types/pact'

const SETTINGS_KEY = 'zubaan.settings.v1'
const PACTS_KEY = 'zubaan.pacts.v1'
const META_KEY = 'zubaan.meta.v1'
const DELETED_KEY = 'zubaan.deleted.v1'
const DRAFT_KEY = 'zubaan.draft.v1'
const LEDGER_KEY = 'zubaan.ledger.v1'
const VOICES_KEY = 'zubaan.voices.v1'
/** Show a backup reminder from this many agreements on; nothing is ever dropped silently. */
export const BACKUP_REMINDER_AT = 200

const LANGUAGES: readonly Language[] = LANGUAGE_IDS
const PROVIDERS: readonly LlmProvider[] = ['none', 'groq', 'openai']
const MODES: readonly UnderstandingMode[] = ['auto', 'basic']

function defaultProvider(): LlmProvider {
  const fromEnv = import.meta.env.VITE_DEFAULT_LLM_PROVIDER
  return fromEnv && PROVIDERS.includes(fromEnv) ? fromEnv : 'none'
}

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'hinglish',
  understandingMode: 'auto',
  llmProvider: defaultProvider(),
  groqApiKey: '',
  openaiApiKey: '',
  speechRate: 0.95,
  showEnglish: false,
  voicePrompts: true,
  hideAmounts: false,
  pinHash: null,
  onboarded: false,
  moreTime: false,
  naturalVoice: true,
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as unknown) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    // Storage may be full or disabled (private mode); the app keeps working in memory.
    return false
  }
}

export function loadSettings(): AppSettings {
  const stored = readJson(SETTINGS_KEY) as Partial<AppSettings> | null
  if (!stored) return DEFAULT_SETTINGS
  return {
    language: LANGUAGES.includes(stored.language as Language) ? (stored.language as Language) : DEFAULT_SETTINGS.language,
    understandingMode: MODES.includes(stored.understandingMode as UnderstandingMode)
      ? (stored.understandingMode as UnderstandingMode)
      : DEFAULT_SETTINGS.understandingMode,
    llmProvider: PROVIDERS.includes(stored.llmProvider as LlmProvider)
      ? (stored.llmProvider as LlmProvider)
      : DEFAULT_SETTINGS.llmProvider,
    groqApiKey: typeof stored.groqApiKey === 'string' ? stored.groqApiKey : '',
    openaiApiKey: typeof stored.openaiApiKey === 'string' ? stored.openaiApiKey : '',
    speechRate:
      typeof stored.speechRate === 'number' && stored.speechRate >= 0.5 && stored.speechRate <= 1.5
        ? stored.speechRate
        : DEFAULT_SETTINGS.speechRate,
    showEnglish: typeof stored.showEnglish === 'boolean' ? stored.showEnglish : DEFAULT_SETTINGS.showEnglish,
    voicePrompts: typeof stored.voicePrompts === 'boolean' ? stored.voicePrompts : DEFAULT_SETTINGS.voicePrompts,
    hideAmounts: typeof stored.hideAmounts === 'boolean' ? stored.hideAmounts : DEFAULT_SETTINGS.hideAmounts,
    pinHash: typeof stored.pinHash === 'string' ? stored.pinHash : null,
    // Existing installs (settings already saved) skip the first-run welcome.
    onboarded: typeof stored.onboarded === 'boolean' ? stored.onboarded : true,
    moreTime: typeof stored.moreTime === 'boolean' ? stored.moreTime : false,
    naturalVoice: typeof stored.naturalVoice === 'boolean' ? stored.naturalVoice : true,
  }
}

export function saveSettings(settings: AppSettings): void {
  writeJson(SETTINGS_KEY, settings)
}

function isSealedPact(value: unknown): value is SealedPact {
  if (!value || typeof value !== 'object') return false
  const v = value as Partial<SealedPact>
  return typeof v.id === 'string' && typeof v.fingerprint === 'string' && !!v.contract && !!v.consent
}

export function loadPacts(): SealedPact[] {
  const stored = readJson(PACTS_KEY)
  return Array.isArray(stored) ? stored.filter(isSealedPact) : []
}

/** Saves a sealed pact. Throws when storage is full so sealing reports failure instead of losing data. */
export function savePact(pact: SealedPact): SealedPact[] {
  const pacts = [pact, ...loadPacts().filter((p) => p.id !== pact.id)]
  if (!writeJson(PACTS_KEY, pacts)) throw new Error('storageFull')
  return pacts
}

export interface DeletedStub {
  id: string
  deletedAt: string
  /** The deleted agreement's fingerprint: the marker still says exactly which agreement existed. */
  fingerprint?: string
}

/** Deletes one pact and leaves a visible marker so a deletion is never silent. */
export function deletePact(id: string, now = new Date()): SealedPact[] {
  const fingerprint = loadPacts().find((p) => p.id === id)?.fingerprint
  const pacts = loadPacts().filter((p) => p.id !== id)
  writeJson(PACTS_KEY, pacts)
  // An agreement's hisaab is its own chain, anchored to its fingerprint: it goes with the agreement.
  const ledger = loadLedger()
  delete ledger[id]
  writeJson(LEDGER_KEY, ledger)
  const voices = readJson(VOICES_KEY) as Record<string, unknown> | null
  if (voices && typeof voices === 'object') {
    delete voices[id]
    writeJson(VOICES_KEY, voices)
  }
  dropCustody(id)
  writeJson(DELETED_KEY, [{ id, deletedAt: now.toISOString(), fingerprint }, ...loadDeleted().filter((d) => d.id !== id)])
  return pacts
}

export function loadDeleted(): DeletedStub[] {
  const stored = readJson(DELETED_KEY)
  return Array.isArray(stored) ? stored.filter((d): d is DeletedStub => typeof d?.id === 'string' && typeof d?.deletedAt === 'string') : []
}

/** Mutable facts about a pact that are not part of its sealed fingerprint. */
export interface PactMeta {
  copySentAt?: string
  copySentVia?: 'whatsapp' | 'telegram' | 'share'
  /** Made by "Try with sample data": shown with a SAMPLE tag and removed together. */
  sample?: boolean
}

/**
 * Each party's voice signature (a short list of numbers describing how they sound, not a recording), kept on this
 * phone so later hisaab entries can be confirmed in the same voice. Never shared, never in receipts or backups.
 */
export interface StoredVoices {
  worker: { v: 1; vector: number[]; voicedFrames: number; sampleRate: number } | null
  employer: { v: 1; vector: number[]; voicedFrames: number; sampleRate: number } | null
}

export function saveVoices(pactId: string, voices: StoredVoices): void {
  if (!voices.worker && !voices.employer) return
  const all = (readJson(VOICES_KEY) as Record<string, StoredVoices> | null) ?? {}
  all[pactId] = voices
  writeJson(VOICES_KEY, all)
}

export function loadVoices(pactId: string): StoredVoices | null {
  const all = readJson(VOICES_KEY) as Record<string, StoredVoices> | null
  const v = all?.[pactId]
  return v && typeof v === 'object' ? v : null
}

/** Every agreement's hisaab rows, by agreement id, oldest first. */
export function loadLedger(): Record<string, LedgerEntry[]> {
  const stored = readJson(LEDGER_KEY)
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {}
  const out: Record<string, LedgerEntry[]> = {}
  for (const [id, rows] of Object.entries(stored as Record<string, unknown>)) {
    if (Array.isArray(rows)) out[id] = rows.filter((r): r is LedgerEntry => typeof r?.hash === 'string' && typeof r?.seq === 'number')
  }
  return out
}

/** Appends confirmed rows to one agreement's chain. Rows are never edited; throws when storage is full. */
export function appendLedger(pactId: string, rows: LedgerEntry[]): Record<string, LedgerEntry[]> {
  const ledger = loadLedger()
  const chain = ledger[pactId] ?? []
  const last = chain[chain.length - 1]
  if (rows.length && rows[0].prevHash !== (last?.hash ?? rows[0].prevHash)) throw new Error('chainMoved')
  ledger[pactId] = [...chain, ...rows]
  if (!writeJson(LEDGER_KEY, ledger)) throw new Error('storageFull')
  return ledger
}

/** Removes everything "Try with sample data" added. Returns the remaining agreements. */
export function removeSampleData(): SealedPact[] {
  const meta = loadMeta()
  const sampleIds = new Set(Object.entries(meta).filter(([, m]) => m.sample).map(([id]) => id))
  const pacts = loadPacts().filter((p) => !sampleIds.has(p.id))
  writeJson(PACTS_KEY, pacts)
  const ledger = loadLedger()
  for (const id of sampleIds) {
    delete ledger[id]
    delete meta[id]
  }
  writeJson(LEDGER_KEY, ledger)
  writeJson(META_KEY, meta)
  return pacts
}

/** Saves sample agreements, their rows and their SAMPLE tags in one go. */
export function saveSampleData(pacts: SealedPact[], ledger: Record<string, LedgerEntry[]>): void {
  const existing = loadPacts().filter((p) => !pacts.some((s) => s.id === p.id))
  const merged = [...pacts, ...existing].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  if (!writeJson(PACTS_KEY, merged)) throw new Error('storageFull')
  writeJson(LEDGER_KEY, { ...loadLedger(), ...ledger })
  const meta = loadMeta()
  for (const p of pacts) meta[p.id] = { ...meta[p.id], sample: true }
  writeJson(META_KEY, meta)
}

export function loadMeta(): Record<string, PactMeta> {
  const stored = readJson(META_KEY)
  return stored && typeof stored === 'object' && !Array.isArray(stored) ? (stored as Record<string, PactMeta>) : {}
}

export function updateMeta(id: string, patch: PactMeta): Record<string, PactMeta> {
  const meta = loadMeta()
  meta[id] = { ...meta[id], ...patch }
  writeJson(META_KEY, meta)
  return meta
}

/** Unfinished session (CHECK / AGREE) kept across reloads and interruptions. */
export function saveDraft(value: unknown): void {
  writeJson(DRAFT_KEY, value)
}

export function loadDraft(): unknown {
  return readJson(DRAFT_KEY)
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(DRAFT_KEY)
  } catch {
    // ignore
  }
}

export interface Backup {
  app: 'zubaan'
  version: 1
  exportedAt: string
  pacts: SealedPact[]
  meta: Record<string, PactMeta>
  deleted: DeletedStub[]
  /** Hisaab rows by agreement id (added after version 1 shipped; optional so older backups still load). */
  ledger?: Record<string, LedgerEntry[]>
  /** Chain-of-custody trails by agreement id (optional, like ledger). */
  custody?: Record<string, CustodyEntry[]>
}

export function exportBackup(now = new Date()): Backup {
  return { app: 'zubaan', version: 1, exportedAt: now.toISOString(), pacts: loadPacts(), meta: loadMeta(), deleted: loadDeleted(), ledger: loadLedger(), custody: loadCustody() }
}

/** Merges a backup into this phone; existing pacts with the same id are kept. Returns how many were added. */
export function importBackup(raw: unknown): number {
  const backup = raw as Partial<Backup> | null
  if (!backup || backup.app !== 'zubaan' || !Array.isArray(backup.pacts)) throw new Error('Not a Zubaan backup file')
  const current = loadPacts()
  const known = new Set(current.map((p) => p.id))
  const incoming = backup.pacts.filter(isSealedPact).filter((p) => !known.has(p.id))
  const merged = [...current, ...incoming].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  if (!writeJson(PACTS_KEY, merged)) throw new Error('Phone storage is full')
  if (backup.meta) writeJson(META_KEY, { ...backup.meta, ...loadMeta() })
  if (backup.ledger && typeof backup.ledger === 'object') {
    // A chain on this phone is kept over an incoming one; chains for newly added agreements come in whole.
    const ledger = loadLedger()
    for (const [id, rows] of Object.entries(backup.ledger)) if (!ledger[id]?.length && Array.isArray(rows)) ledger[id] = rows
    writeJson(LEDGER_KEY, ledger)
  }
  importCustody(backup.custody)
  return incoming.length
}

/** Removes every agreement, marker and draft. Recordings are removed by the caller. */
export function clearAllData(): void {
  clearCustody()
  for (const key of [PACTS_KEY, META_KEY, DELETED_KEY, DRAFT_KEY, LEDGER_KEY, VOICES_KEY]) {
    try {
      localStorage.removeItem(key)
    } catch {
      // ignore
    }
  }
}

export function pactIdExists(id: string): boolean {
  return loadPacts().some((p) => p.id === id)
}
