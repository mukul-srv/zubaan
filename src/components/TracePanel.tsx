import { useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import { resumeCopy } from '../i18n/resume'
import { clearTrace, loadTrace } from '../services/trace/trace'
import { Button } from './Button'

/** Latest session's steps with timings and engine attempts / fallbacks, for finding out why a pact was slow or fell back. */
export function TracePanel() {
  const language = useLanguage()
  const [events, setEvents] = useState(loadTrace)
  const latest = Math.max(0, ...events.map((e) => e.sessionId))
  const rows = events.filter((e) => e.sessionId === latest)
  return (
    <section aria-labelledby="trace-title" className="flex flex-col gap-3">
      <h3 id="trace-title" className="text-lg font-bold">
        {resumeCopy('traceTitle', language)}
      </h3>
      {rows.length === 0 ? (
        <p>{resumeCopy('traceEmpty', language)}</p>
      ) : (
        <ol className="flex flex-col gap-1 font-mono text-sm">
          {rows.map((e, i) => (
            <li key={i} className={e.ok === false ? 'text-red-400' : undefined}>
              {new Date(e.at).toLocaleTimeString()} {e.step}
              {e.ms !== undefined && ` ${e.ms} ms`}
              {e.ok !== undefined && (e.ok ? ' ok' : ' failed')}
              {e.detail && ` (${e.detail})`}
            </li>
          ))}
        </ol>
      )}
      <Button
        variant="secondary"
        block
        onClick={() => {
          clearTrace()
          setEvents([])
        }}
      >
        {resumeCopy('traceClear', language)}
      </Button>
    </section>
  )
}
