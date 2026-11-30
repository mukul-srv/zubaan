/** One scored attempt. Only numbers are kept — never audio. */
export interface VoiceTrial {
  at: string
  pair: number
  /** Whose turn it was (the voice the app compares against). */
  turn: 1 | 2
  /** Who really spoke, as recorded by the person running the test. */
  speaker: 1 | 2
  own: number | null
  other: number | null
  verdict: 'match' | 'mismatch' | 'too-short'
  enrolSimilarity: number
  thresholds: string
  device: string
}

const KEY = 'zubaan.voicetest.v1'

export function loadTrials(): VoiceTrial[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown
    return Array.isArray(raw) ? (raw as VoiceTrial[]) : []
  } catch {
    return []
  }
}

export function saveTrials(trials: VoiceTrial[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(trials))
  } catch {
    // storage full: the latest attempt is still shown on screen
  }
}

export function trialsToCsv(trials: VoiceTrial[]): string {
  const head = 'at,pair,turn,speaker,genuine,own,other,verdict,enrol_similarity,thresholds,device'
  const rows = trials.map((r) =>
    [r.at, r.pair, r.turn, r.speaker, r.turn === r.speaker ? 1 : 0, r.own ?? '', r.other ?? '', r.verdict, r.enrolSimilarity, r.thresholds, JSON.stringify(r.device)].join(','),
  )
  return [head, ...rows].join('\n')
}
