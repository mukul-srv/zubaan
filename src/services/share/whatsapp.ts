import { formatRate, formatTimestamp, pendingText } from '../../i18n/format'
import { label } from '../../i18n/labels'
import type { SealedPact } from '../../types/pact'
import { shortFingerprint } from '../certificate/seal'

export function buildShareText(pact: SealedPact): string {
  const { contract, language } = pact
  const pending = pendingText(language)
  const L = (key: Parameters<typeof label>[0]) => label(key, language)
  const lines = [
    `*Zubaan ${L('agreement')}* #${pact.id}`,
    `${L('trade')}: ${contract.trade}`,
    `${L('rate')}: ${formatRate(contract.rate_amount, contract.rate_unit, language)}`,
    `${L('duration')}: ${contract.duration}`,
    `${L('settlement')}: ${contract.settlement_day}`,
  ]
  if (contract.perks.length > 0) lines.push(`${L('perks')}: ${contract.perks.join(', ')}`)
  lines.push(`${L('worker')}: ${contract.worker_name ?? pending} | ${L('employer')}: ${contract.employer_name ?? pending}`)
  const agreedLine: Record<SealedPact['language'], string> = {
    hinglish: "Dono ne 'Haan' kaha",
    hindi: "दोनों ने 'हाँ' कहा",
    english: "Both said 'Yes'",
  }
  lines.push(`✅ ${agreedLine[language]} · ${formatTimestamp(pact.createdAt, language)}`)
  lines.push(`🔒 ${L('fingerprint')}: ${shortFingerprint(pact.fingerprint)}`)
  return lines.join('\n')
}

export function whatsappUrl(pact: SealedPact): string {
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(buildShareText(pact))}`
}
