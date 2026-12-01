import { useMemo, useState } from 'react'
import { Button } from '../components/Button'
import { PactTile } from '../components/PactTile'
import { ScreenHeading, Txt } from '../components/ui'
import { usePrefs } from '../components/prefs'
import { formatTimestamp } from '../i18n/format'
import { useLanguage } from '../i18n/LanguageContext'
import { t } from '../i18n/ui'
import { shortCode } from '../services/receipt/code'
import { BACKUP_REMINDER_AT, type DeletedStub, type PactMeta } from '../services/storage/local'
import type { SealedPact } from '../types/pact'

interface AgreementsScreenProps {
  pacts: SealedPact[]
  meta: Record<string, PactMeta>
  deleted: DeletedStub[]
  onOpen: (pact: SealedPact) => void
  onStart: () => void
  onHome: () => void
}

/** Every agreement on this phone, searchable, optionally grouped by worker. Deletions leave a visible marker. */
export function AgreementsScreen({ pacts, meta, deleted, onOpen, onStart, onHome }: AgreementsScreenProps) {
  const language = useLanguage()
  const [query, setQuery] = useState('')
  const [grouped, setGrouped] = useState(false)
  const { hideAmounts } = usePrefs()

  const replacedBy = useMemo(() => {
    const map: Record<string, string> = {}
    for (const p of pacts) if (p.replaces) map[p.replaces] = p.id
    return map
  }, [pacts])

  const q = query.trim().toLowerCase()
  const matches = q
    ? pacts.filter((p) =>
        [p.id, p.contract.worker_name, p.contract.employer_name, p.contract.trade, hideAmounts ? null : String(p.contract.rate_amount)]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q)),
      )
    : pacts

  const groups = grouped
    ? Object.entries(
        matches.reduce<Record<string, SealedPact[]>>((acc, p) => {
          const key = p.contract.worker_name ?? t('noName', language)
          ;(acc[key] ??= []).push(p)
          return acc
        }, {}),
      )
    : [['', matches] as [string, SealedPact[]]]

  return (
    <div className="flex flex-col gap-5">
      <ScreenHeading>
        <Txt k="agreementsTitle" />
      </ScreenHeading>

      {pacts.length >= BACKUP_REMINDER_AT && (
        <p role="note" className="text-base">
          <Txt k="storageWarn" vars={{ n: pacts.length }} />
        </p>
      )}

      {pacts.length === 0 ? (
        <>
          <p className="text-lg">
            <Txt k="noAgreements" />
          </p>
          <Button size="lg" block onClick={onStart}>
            <Txt k="startTalking" />
          </Button>
        </>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <label htmlFor="agreement-search" className="text-base font-semibold">
              <Txt k="search" />
            </label>
            <input
              id="agreement-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="min-h-14 rounded-md border-[3px] border-amber-400 bg-slate-950 px-4 text-lg"
            />
          </div>
          <label className="flex min-h-12 items-center gap-3 text-lg">
            <input type="checkbox" checked={grouped} onChange={(e) => setGrouped(e.target.checked)} className="size-6" />
            <Txt k="groupByWorker" />
          </label>
          <p role="status" className="sr-only">
            {t('resultsCount', language, { n: matches.length })}
          </p>
          {matches.length === 0 && (
            <p className="text-lg">
              <Txt k="noResults" vars={{ q: query }} />
            </p>
          )}
          {groups.map(([name, items]) => (
            <section key={name || 'all'} aria-label={name || t('agreementsTitle', language)} className="flex flex-col gap-3">
              {name && <h2 className="text-lg font-bold">{name}</h2>}
              <ul className="flex flex-col gap-3">
                {items.map((p) => (
                  <li key={p.id}>
                    <PactTile pact={p} meta={meta[p.id]} replacedBy={replacedBy[p.id]} onOpen={() => onOpen(p)} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}

      {deleted.length > 0 && (
        <section aria-labelledby="deleted-heading">
          <h2 id="deleted-heading" className="text-lg font-bold">
            <Txt k="deletedHeading" />
          </h2>
          <ul className="flex flex-col gap-1 text-base">
            {deleted.map((d) => (
              <li key={d.id}>
                {t('deletedStub', language, { id: d.id, when: formatTimestamp(d.deletedAt, language) })}
                {d.fingerprint && <span className="ml-1 font-mono text-sm">({shortCode(d.fingerprint)})</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Button variant="ghost" block onClick={onHome}>
        <Txt k="home" />
      </Button>
    </div>
  )
}
