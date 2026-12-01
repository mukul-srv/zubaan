import type { Language, ParserEngine } from '../types/pact'
import { INDIC_LABELS } from './indicLabels'
import { localize, type Localized } from './languages'
import { LOCALES } from './locales'

export type LabelSet = Localized

export const LABELS = {
  agreement: { hinglish: 'Samjhauta', hindi: 'समझौता', english: 'Agreement' },
  startRecording: { hinglish: 'Baatcheet record karein', hindi: 'बातचीत रिकॉर्ड करें', english: 'Record conversation' },
  language: { hinglish: 'Bhasha', hindi: 'भाषा', english: 'Language' },
  demo: { hinglish: 'Namoona baatcheet', hindi: 'नमूना बातचीत', english: 'Demo scenario' },
  listening: { hinglish: 'Sun raha hai…', hindi: 'सुन रहा है…', english: 'Listening…' },
  liveTranscript: { hinglish: 'Live likhawat', hindi: 'लाइव लिखावट', english: 'Live transcript' },
  cancel: { hinglish: 'Radd karein', hindi: 'रद्द करें', english: 'Cancel' },
  draftPact: { hinglish: 'Shartein', hindi: 'शर्तें', english: 'Terms' },
  worker: { hinglish: 'Karigar', hindi: 'कारीगर', english: 'Worker' },
  employer: { hinglish: 'Malik', hindi: 'मालिक', english: 'Employer' },
  trade: { hinglish: 'Kaam', hindi: 'काम', english: 'Work' },
  rate: { hinglish: 'Mazdoori', hindi: 'मज़दूरी', english: 'Pay' },
  rateUnit: { hinglish: 'Kis hisaab se', hindi: 'किस हिसाब से', english: 'Per day / month / job' },
  duration: { hinglish: 'Kitne din', hindi: 'कितने दिन', english: 'How long' },
  perks: { hinglish: 'Saath mein milega', hindi: 'साथ में मिलेगा', english: 'Extras' },
  settlement: { hinglish: 'Paisa kab milega', hindi: 'पैसा कब मिलेगा', english: 'Payment day' },
  pending: { hinglish: 'Aapasi sehmati baaki', hindi: 'आपसी सहमति बाकी', english: 'Pending mutual agreement' },
  consent: { hinglish: 'Dono ki Haan', hindi: 'दोनों की हाँ', english: 'Both say yes' },
  workerYes: { hinglish: 'Karigar: Haan', hindi: 'कारीगर: हाँ', english: 'Worker: Yes' },
  certificate: { hinglish: 'Pramaan-patra', hindi: 'प्रमाण-पत्र', english: 'Certificate' },
  download: { hinglish: 'Raseed download', hindi: 'रसीद डाउनलोड', english: 'Download Receipt' },
  whatsapp: { hinglish: 'WhatsApp par bhejein', hindi: 'WhatsApp पर भेजें', english: 'Share via WhatsApp' },
  history: { hinglish: 'Pichhle samjhaute', hindi: 'पिछले समझौते', english: 'Past agreements' },
  settings: { hinglish: 'Settings', hindi: 'सेटिंग्स', english: 'Settings' },
  verify: { hinglish: 'Jaanch karein', hindi: 'जाँच करें', english: 'Verify' },
  noSpeech: { hinglish: 'Koi aawaz nahi suni gayi', hindi: 'कोई आवाज़ नहीं सुनी गई', english: 'No speech heard' },
  speakAgain: { hinglish: 'Dobara bolein', hindi: 'दोबारा बोलें', english: 'Please speak again' },
  resume: { hinglish: 'Phir se sunein', hindi: 'फिर से सुनें', english: 'Resume listening' },
  fingerprint: { hinglish: 'Digital chhaap', hindi: 'डिजिटल छाप', english: 'Fingerprint' },
  save: { hinglish: 'Save karein', hindi: 'सेव करें', english: 'Save' },
  close: { hinglish: 'Band karein', hindi: 'बंद करें', english: 'Close' },
  addPerk: { hinglish: 'Aur jodein', hindi: 'और जोड़ें', english: 'Add an extra' },
  speakPlaceholder: {
    hinglish: 'Boliye — shabd yahan dikhenge…',
    hindi: 'बोलिए — शब्द यहाँ दिखेंगे…',
    english: 'Start talking — words will appear here…',
  },
  conversationOver: { hinglish: 'Baat khatam?', hindi: 'बात ख़त्म?', english: 'Conversation over?' },
  keepListening: { hinglish: 'Aur sunein', hindi: 'और सुनें', english: 'Keep listening' },
  handsFree: {
    hinglish: 'Phone rakh dijiye aur aaram se baat kijiye. Baat khatam hote hi Zubaan khud samajh lega.',
    hindi: 'फ़ोन रख दीजिए और आराम से बात कीजिए। बात ख़त्म होते ही ज़ुबान ख़ुद समझ लेगा।',
    english: 'Put the phone down and talk naturally. Zubaan wraps up on its own when the conversation ends.',
  },
  aiUnderstood: { hinglish: 'AI ne samjha', hindi: 'AI ने समझा', english: 'AI understood' },
  summary: { hinglish: 'Saar', hindi: 'सार', english: 'Summary' },
  conditions: { hinglish: 'Badalti shartein', hindi: 'बदलती शर्तें', english: 'Conditional terms' },
  confirmThese: { hinglish: 'Yeh pakka karein', hindi: 'यह पक्का करें', english: 'Please confirm' },
  understanding: { hinglish: 'Samajh', hindi: 'समझ', english: 'Understanding' },
} satisfies Record<string, LabelSet>

export type LabelKey = keyof typeof LABELS

export function label(key: LabelKey, language: Language): string {
  const translated = LOCALES[language]?.labels[key] ?? (INDIC_LABELS[language] as Partial<Record<LabelKey, string>> | undefined)?.[key]
  return translated ?? localize(LABELS[key] as LabelSet, language)
}

/**
 * Primary label in the chosen language with English as the secondary line, so every label stays
 * bilingual (English users see Hinglish as the secondary). Untranslated labels show once.
 */
export function bilingual(key: LabelKey, language: Language): { primary: string; secondary: string } {
  if (language === 'english') return { primary: LABELS[key].english, secondary: LABELS[key].hinglish }
  const primary = label(key, language)
  return { primary, secondary: primary === LABELS[key].english ? '' : LABELS[key].english }
}

/** Engine display name, and where it runs (a copy key in src/i18n/ui.ts). */
export const ENGINE_LABELS: Record<ParserEngine, { name: string; where: 'whereOnPhone' | 'whereOnComputer' | 'whereCloud' | 'whereOffline' }> = {
  'apple-intelligence': {
    name: 'Apple Intelligence',
    where: 'whereOnPhone',
  },
  'gemini-nano': {
    name: 'Gemini Nano',
    where: 'whereOnPhone',
  },
  'chrome-ai': {
    name: 'Chrome AI (Gemini Nano)',
    where: 'whereOnComputer',
  },
  groq: { name: 'Groq · Llama 3.3', where: 'whereCloud' },
  openai: { name: 'OpenAI · GPT-4o mini', where: 'whereCloud' },
  heuristic: {
    name: 'Basic niyam / rules',
    where: 'whereOffline',
  },
}
