import { beforeEach, describe, expect, it, vi } from 'vitest'
import { capTrace, clearTrace, loadTrace, recordTrace, TRACE_KEY, traceSessionId, type TraceEvent } from './trace'

const ev = (sessionId: number, at: number): TraceEvent => ({ sessionId, at, step: 's' })

describe('trace store', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    })
  })

  it('records events under the app session id', () => {
    recordTrace({ step: 'PARSING', ms: 12 })
    recordTrace({ step: 'engine', ok: true, detail: 'x' })
    const events = loadTrace()
    expect(events).toHaveLength(2)
    expect(events[0]).toMatchObject({ sessionId: traceSessionId, step: 'PARSING', ms: 12 })
  })

  it('keeps the newest 40 sessions and at most 1000 events', () => {
    const sessions = Array.from({ length: 45 }, (_, i) => ev(i + 1, i + 1))
    expect(new Set(capTrace(sessions).map((e) => e.sessionId)).size).toBe(40)
    expect(capTrace(sessions).some((e) => e.sessionId === 1)).toBe(false)
    const many = Array.from({ length: 1200 }, (_, i) => ev(1, i))
    const capped = capTrace(many)
    expect(capped).toHaveLength(1000)
    expect(capped[0].at).toBe(200)
  })

  it('ignores corrupt storage and never throws on write failure', () => {
    localStorage.setItem(TRACE_KEY, '{nope')
    expect(loadTrace()).toEqual([])
    localStorage.setItem(TRACE_KEY, JSON.stringify([{ bad: 1 }, ev(1, 1)]))
    expect(loadTrace()).toHaveLength(1)
    localStorage.setItem = () => {
      throw new Error('full')
    }
    expect(() => recordTrace({ step: 'x' })).not.toThrow()
    clearTrace()
    expect(loadTrace()).toEqual([])
  })
})
