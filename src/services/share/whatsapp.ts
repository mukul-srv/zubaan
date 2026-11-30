import { formatRate, formatTimestamp, pendingText } from '../../i18n/format'
import { label } from '../../i18n/labels'
import { localize, type Localized } from '../../i18n/languages'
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
  return lines.join('\n')
}

export function whatsappUrl(pact: SealedPact): string {
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(buildShareText(pact))}`
}
