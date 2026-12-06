/** Step-by-step record of recent pact sessions, kept on this phone so a failure can be traced afterwards. */
export interface TraceEvent {
  /** Time the app run (session) started. */
  sessionId: number
  at: number
  step: string
  /** Time spent in the previous step, or how long an engine attempt took. */
  ms?: number
  ok?: boolean
  detail?: string
}

export const TRACE_KEY = 'zubaan.trace.v1'
const MAX_SESSIONS = 40
const MAX_EVENTS = 1000

export const traceSessionId = Date.now()

export function loadTrace(): TraceEvent[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(TRACE_KEY) ?? '[]')
    return Array.isArray(raw)
      ? raw.filter((e): e is TraceEvent => !!e && typeof e.sessionId === 'number' && typeof e.at === 'number' && typeof e.step === 'string')
      : []
  } catch {
    return []
  }
}

/** Keeps only the newest sessions and events. */
export function capTrace(events: TraceEvent[]): TraceEvent[] {
  const ids = [...new Set(events.map((e) => e.sessionId))].sort((a, b) => b - a).slice(0, MAX_SESSIONS)
  return events.filter((e) => ids.includes(e.sessionId)).slice(-MAX_EVENTS)
}

/** Never throws: tracing must not break a pact. */
export function recordTrace(event: Omit<TraceEvent, 'sessionId' | 'at'> & Partial<Pick<TraceEvent, 'sessionId' | 'at'>>): void {
  try {
    const full: TraceEvent = { sessionId: traceSessionId, at: Date.now(), ...event }
    localStorage.setItem(TRACE_KEY, JSON.stringify(capTrace([...loadTrace(), full])))
  } catch {
    // ignore (storage full or blocked)
  }
}

export function clearTrace(): void {
  try {
    localStorage.removeItem(TRACE_KEY)
  } catch {
    // ignore
  }
}
