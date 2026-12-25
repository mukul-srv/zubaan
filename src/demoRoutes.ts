/**
 * Demo routes: every screen is reachable by URL (e.g. /#/check) with a ready sample agreement, so a demo video
 * can jump straight to any step. Nothing is gated on these routes (no PIN, no welcome).
 */
import { presetTranscript } from './data/presets'
import type { MachineState, ReviewData } from './machine/pactMachine'
import { sealPact } from './services/certificate/seal'
import type { SealedPact } from './types/pact'

const DEMO_ROUTES = [
  'welcome', 'home', 'enroll', 'listening', 'check', 'agree', 'sealing', 'done', 'receipt',
  'agreements', 'verify', 'practice', 'settings', 'voicetest', 'hisaab', 'paper', 'ask', 'dashboard',
] as const
export type DemoRoute = (typeof DEMO_ROUTES)[number]

export function routeFromHash(hash: string): DemoRoute | null {
  const m = /^#\/([a-z]+)/.exec(hash)
  return m && (DEMO_ROUTES as readonly string[]).includes(m[1]) ? (m[1] as DemoRoute) : null
}

function sampleReview(): ReviewData {
  const transcript = presetTranscript('painting', 'hinglish')
  return {
    source: 'mic',
    presetId: null,
    renewOf: null,
    recordingConsent: {
      worker: { name: 'Ramesh', heard: 'Main Ramesh, haan theek hai', at: new Date().toISOString(), clipId: null, clipDigest: null },
      employer: { name: 'Sharma', heard: 'Main Sharma, haan theek hai', at: new Date().toISOString(), clipId: null, clipDigest: null },
      keepAudio: true,
      voicesDistinct: true,
      languages: { worker: 'hinglish', employer: 'hinglish' },
    },
    voices: { worker: null, employer: null },
    capture: { transcript, source: 'mic', recordingId: null, peaks: [], durationMs: 42000 },
    draft: {
      worker_name: 'Ramesh',
      employer_name: 'Sharma',
      trade: 'Painting (Putai)',
      rate_amount: 800,
      rate_unit: 'per_day',
      duration: '3 din',
      perks: ['Chai-nashta', 'Saamaan employer dega'],
      settlement_day: 'Shanivar',
      raw_transcript: transcript,
    },
    engine: 'gemini-nano',
    tier: 'ai',
    insights: {
      summary: 'Ramesh 3 din Sharma ji ke flat ki putai karega, 800 rupaye roz par. Paisa Shanivar ko.',
      conditions: ['Pehle 900 maanga, 800 roz par tay hua'],
      unclear: [],
    },
    evidence: {
      worker_name: { source: 'enrolment', pending: false },
      employer_name: { source: 'enrolment', pending: false },
      rate_amount: { source: 'manual', pending: false },
      rate_unit: { source: 'manual', pending: false },
      settlement_day: { source: 'manual', pending: false },
    },
    settlementLater: false,
    amountConflict: null,
    history: [],
  }
}

async function samplePact(): Promise<SealedPact> {
  const r = sampleReview()
  const now = new Date()
  const voice = (heard: string) => ({ clipId: null, clipDigest: null, heard, match: 'match' as const, score: 0.42, otherScore: -0.31 })
  return sealPact({
    contract: { ...r.draft, trade: r.draft.trade!, rate_amount: 800, rate_unit: 'per_day', duration: '3 din', settlement_day: 'Shanivar' },
    consent: {
      worker: { method: 'voice', at: now.toISOString(), voice: voice('Haan, main sehmat hoon') },
      employer: { method: 'voice', at: now.toISOString(), voice: voice('Haan ji, pakka') },
    },
    language: 'hinglish',
    source: 'mic',
    parserEngine: 'gemini-nano',
    recordingId: null,
    audioDigest: null,
    peaks: [0.2, 0.5, 0.8, 0.6, 0.3, 0.7, 0.9, 0.4, 0.6, 0.5, 0.8, 0.3],
    insights: r.insights,
    recordingConsent: r.recordingConsent ?? undefined,
    now,
    exists: () => false,
  })
}

/** Machine state to show for a route, or null when the route is a view (home, agreements, ...). */
export async function stateForRoute(route: DemoRoute): Promise<MachineState | null> {
  const r = sampleReview()
  switch (route) {
    case 'enroll':
      return { status: 'ENROLL', startedAt: Date.now(), ...r, recordingConsent: null }
    case 'listening':
      return { status: 'LISTENING', startedAt: Date.now(), ...r, source: 'demo', presetId: 'painting' }
    case 'check':
      return { status: 'CHECK', ...r }
    case 'agree':
      return { status: 'AGREE', ...r, consent: { worker: null, employer: null } }
    case 'sealing': {
      const at = new Date().toISOString()
      return { status: 'SEALING', ...r, consent: { worker: { method: 'voice', at }, employer: { method: 'voice', at } }, sealAt: Date.now() + 600000 }
    }
    case 'done':
      return { status: 'CONFIRMED', pact: await samplePact(), fresh: true, practice: false }
    case 'receipt':
      return { status: 'CONFIRMED', pact: await samplePact(), fresh: false, practice: false }
    default:
      return null
  }
}
