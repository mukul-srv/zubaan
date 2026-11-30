import { formatRate, formatTimestamp, pendingText } from '../../i18n/format'
import { label } from '../../i18n/labels'
import { localize, type Localized } from '../../i18n/languages'
import { t } from '../../i18n/ui'
import type { Language, SealedPact } from '../../types/pact'
import { shortFingerprint } from '../certificate/seal'
import { receiptLink, shortCode } from '../receipt/code'

/** Plain-text receipt for messaging apps. `code` is the portable check code any Zubaan app can verify. */
export function buildShareText(pact: SealedPact, code?: string, forLanguage?: Language): string {
  const { contract } = pact
  const language = forLanguage ?? pact.language
  const pending = pendingText(language)
  const L = (key: Parameters<typeof label>[0]) => label(key, language)
  const lines = [
    `*Zubaan ${L('agreement')}* #${pact.id}`,
    ...(code && receiptLink(code) ? [t('verifyLinkLine', language, { link: receiptLink(code)! })] : []),
    `${L('trade')}: ${contract.trade}`,
    `${L('rate')}: ${formatRate(contract.rate_amount, contract.rate_unit, language)}`,
    `${L('duration')}: ${contract.duration}`,
    `${L('settlement')}: ${contract.settlement_day ?? t('settlementLaterValue', language)}`,
  ]
  if (contract.perks.length > 0) lines.push(`${L('perks')}: ${contract.perks.join(', ')}`)
  lines.push(`${L('worker')}: ${contract.worker_name ?? pending} | ${L('employer')}: ${contract.employer_name ?? pending}`)
  const agreedLine: Localized = {
    hinglish: "Dono ne 'Haan' kaha",
    hindi: "दोनों ने 'हाँ' कहा",
    english: "Both said 'Yes'",
    bengali: "দুজনেই 'হ্যাঁ' বলেছেন",
    marathi: "दोघांनीही 'हो' म्हटले",
    gujarati: "બંનેએ 'હા' કહ્યું",
    punjabi: "ਦੋਵਾਂ ਨੇ 'ਹਾਂ' ਕਿਹਾ",
    tamil: "இருவரும் 'ஆம்' என்றனர்",
    telugu: "ఇద్దరూ 'అవును' అన్నారు",
    kannada: "ಇಬ್ಬರೂ 'ಹೌದು' ಎಂದರು",
    malayalam: "ഇരുവരും 'അതെ' എന്ന് പറഞ്ഞു",
    odia: "ଦୁହେଁ 'ହଁ' କହିଲେ",
    urdu: "دونوں نے 'ہاں' کہا",
    assamese: "দুয়োজনে 'হয়' বুলিলে",
  }
  lines.push(`✅ ${localize(agreedLine, language)} · ${formatTimestamp(pact.createdAt, language)}`)
  lines.push(`🔒 ${L('fingerprint')}: ${shortFingerprint(pact.fingerprint)}`)
  if (pact.replaces) lines.push(t('replaces', language, { id: pact.replaces }))
  lines.push(t('legalLine', language))
  lines.push(`${t('shortCodeLabel', language)}: ${shortCode(pact.fingerprint)}`)
  if (pact.signature) lines.push(`${t('phoneSign', language)}: ${pact.signature.keyId}`)
  if (code) lines.push('', `${t('receiptCode', language)} (${t('checkReceipt', language)} → Zubaan):`, code)
  return lines.join('\n')
}

/** Indian mobile number → WhatsApp's international form, or null if it does not look like one. */
export function normalisePhone(input: string): string | null {
  const digits = input.replace(/\D/g, '').replace(/^(?:91|0)(?=\d{10}$)/, '')
  return /^[6-9]\d{9}$/.test(digits) ? `91${digits}` : null
}

export function whatsappUrl(pact: SealedPact, code?: string, phone?: string | null, forLanguage?: Language): string {
  const text = encodeURIComponent(buildShareText(pact, code, forLanguage))
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://api.whatsapp.com/send?text=${text}`
}

export function telegramUrl(pact: SealedPact, code?: string, link?: string | null, forLanguage?: Language): string {
  // Telegram requires a url parameter; without an app link the check code stands in for it.
  const params = new URLSearchParams({ url: link || code || pact.id, text: buildShareText(pact, code, forLanguage) })
  return `https://t.me/share/url?${params.toString()}`
}
