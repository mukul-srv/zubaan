import { SEAL_UNDO_MS, type MachineState, type Status } from './pactMachine'

/** An unfinished mic session kept on this phone. v1 drafts (CHECK / AGREE only) have the same shape and still load. */
export interface Checkpoint {
  v: 2
  state: MachineState
}

const SAVED: readonly Status[] = ['ENROLL', 'LISTENING', 'PARSING', 'CHECK', 'AGREE', 'SEALING']
const REVIEW: readonly Status[] = ['CHECK', 'AGREE', 'SEALING']

/** What to store for this state, or null (practice runs, idle, confirmed). Plain JSON: voices are number arrays, clips live in IndexedDB by id. */
export function serializeCheckpoint(state: MachineState): Checkpoint | null {
  return SAVED.includes(state.status) && 'source' in state && state.source === 'mic' ? { v: 2, state } : null
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/**
 * Validates a stored value and returns the state to resume from, or null when it is missing, old or damaged.
 * Steps that cannot continue as they were move to the nearest safe one: LISTENING restarts, SEALING gets a fresh undo window.
 */
export function restoreCheckpoint(raw: unknown, now = Date.now()): MachineState | null {
  if (!isObj(raw) || (raw.v !== 1 && raw.v !== 2) || !isObj(raw.state)) return null
  const s = raw.state
  const status = s.status as Status
  if (!SAVED.includes(status) || s.source !== 'mic' || !isObj(s.voices)) return null
  if (s.renewOf !== null && !isObj(s.renewOf)) return null
  if (s.recordingConsent !== null) {
    if (!isObj(s.recordingConsent)) return null
    for (const party of ['worker', 'employer']) {
      const entry = s.recordingConsent[party]
      if (entry != null && (!isObj(entry) || (entry.name != null && typeof entry.name !== 'string'))) return null
    }
  }
  if (status === 'PARSING' || REVIEW.includes(status)) {
    if (!isObj(s.capture) || typeof s.capture.transcript !== 'string') return null
  }
  if (REVIEW.includes(status)) {
    if (!isObj(s.draft) || !Array.isArray(s.draft.perks) || !isObj(s.insights) || !Array.isArray(s.insights.conditions)) return null
    if (typeof s.engine !== 'string' || (s.tier !== 'ai' && s.tier !== 'basic')) return null
  }
  if (status === 'AGREE' && !(isObj(s.consent) && 'worker' in s.consent && 'employer' in s.consent)) return null
  if (status === 'SEALING' && !(isObj(s.consent) && isObj(s.consent.worker) && isObj(s.consent.employer))) return null
  const state = s as unknown as MachineState
  if (state.status === 'ENROLL' || state.status === 'LISTENING') return { ...state, startedAt: now }
  if (state.status === 'SEALING') return { ...state, sealAt: now + SEAL_UNDO_MS, saving: false }
  return state
}
