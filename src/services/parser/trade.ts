import { normalizeForParsing } from '../../lib/hindi'
import { TRADES } from './dictionaries'

/** Finds the trade behind any wording: an exact dictionary label in any language, else the spoken-word patterns. */
export function tradeKey(trade: string | null): string | null {
  if (!trade) return null
  const exact = TRADES.find((entry) => Object.values(entry.label).some((label) => label === trade))
  if (exact) return exact.key
  const text = normalizeForParsing(trade)
  return (
    TRADES.find((entry) => {
      entry.pattern.lastIndex = 0
      return entry.pattern.test(text)
    })?.key ?? null
  )
}
