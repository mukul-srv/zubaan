import { formatRate, formatRupees } from '../../i18n/format'
import { t } from '../../i18n/ui'
import type { Language, LedgerEntry, SealedPact } from '../../types/pact'
import { encodeStatement, publicBaseUrl } from '../receipt/code'
import type { Hisaab } from './derive'
import { balanceText, dateText, entryText, partyName } from './words'

/**
 * Plain-text account statement for WhatsApp / Telegram: who, terms, every live row, the totals, and a ZBH1 code
 * that lets the other party's phone re-check the agreement and the whole chain.
 */
export async function buildStatement(pact: SealedPact, chain: LedgerEntry[], h: Hisaab, language: Language): Promise<{ text: string; code: string | null }> {
  const unit = pact.contract.rate_unit
  const lines = [
    t('statementHeader', language, { id: pact.id }),
    t('hisaabWith', language, { worker: partyName(pact, 'worker', language), employer: partyName(pact, 'employer', language) }),
    `${pact.contract.trade} · ${formatRate(pact.contract.rate_amount, unit, pact.language)}`,
    '',
    ...chain.filter((r) => !h.voided.has(r.id)).map((r) => `• ${dateText(new Date(`${r.day}T12:00:00`), language)}: ${entryText(r, chain, unit, language)}`),
    '',
    t('statementBalance', language, { earned: formatRupees(h.earned), paid: formatRupees(h.paid), status: balanceText(h, pact, language) }),
  ]
  let code: string | null = null
  try {
    code = await encodeStatement(pact, chain)
  } catch {
    code = null
  }
  if (code) {
    const base = publicBaseUrl()
    lines.push('', t('statementCheck', language), base ? `${base}#verify=${code}` : code)
  }
  return { text: lines.join('\n'), code }
}
