import { missingMandatory, PENDING_TERM } from '../machine/pactMachine'
import type { DraftField, Language, PactContract, PactDraft, RateUnit } from '../types/pact'
import { label, type LabelKey } from './labels'
import { languageInfo, localize, type Localized } from './languages'

const RATE_UNIT_LABELS: Record<RateUnit, Localized> = {
  per_day: {
    hinglish: 'roz ka',
    hindi: 'रोज़ का',
    english: 'per day',
    bengali: 'প্রতিদিন',
    marathi: 'रोजचे',
    gujarati: 'રોજના',
    punjabi: 'ਰੋਜ਼ਾਨਾ',
    tamil: 'ஒரு நாளுக்கு',
    telugu: 'రోజుకు',
    kannada: 'ದಿನಕ್ಕೆ',
    malayalam: 'ദിവസേന',
    odia: 'ଦିନକୁ',
    urdu: 'روزانہ',
    assamese: 'দৈনিক',
  },
  per_month: {
    hinglish: 'mahine ka',
    hindi: 'महीने का',
    english: 'per month',
    bengali: 'প্রতি মাসে',
    marathi: 'महिन्याचे',
    gujarati: 'મહિનાના',
    punjabi: 'ਮਹੀਨੇ ਦੇ',
    tamil: 'மாதத்திற்கு',
    telugu: 'నెలకు',
    kannada: 'ತಿಂಗಳಿಗೆ',
    malayalam: 'മാസത്തിൽ',
    odia: 'ମାସକୁ',
    urdu: 'ماہانہ',
    assamese: 'মাহেকীয়া',
  },
  fixed_job: {
    hinglish: 'poore kaam ka',
    hindi: 'पूरे काम का',
    english: 'for the whole job',
    bengali: 'পুরো কাজের জন্য',
    marathi: 'पूर्ण कामाचे',
    gujarati: 'આખા કામના',
    punjabi: 'ਪੂਰੇ ਕੰਮ ਦੇ',
    tamil: 'முழு வேலைக்கு',
    telugu: 'మొత్తం పనికి',
    kannada: 'ಪೂರ್ತಿ ಕೆಲಸಕ್ಕೆ',
    malayalam: 'മുഴുവൻ ജോലിക്ക്',
    odia: 'ପୁରା କାମ ପାଇଁ',
    urdu: 'پورے کام کا',
    assamese: 'গোটেই কামৰ বাবে',
  },
}

export const RATE_UNIT_OPTIONS: readonly RateUnit[] = ['per_day', 'per_month', 'fixed_job']

export function rateUnitLabel(unit: RateUnit, language: Language): string {
  return localize(RATE_UNIT_LABELS[unit], language)
}

export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`
}

export function formatRate(amount: number | null, unit: RateUnit | null, language: Language): string | null {
  if (amount === null) return null
  return unit ? `${formatRupees(amount)} ${rateUnitLabel(unit, language)}` : formatRupees(amount)
}

export function pendingText(language: Language): string {
  return language === 'hinglish' ? PENDING_TERM : label('pending', language)
}

export function formatTimestamp(iso: string, language: Language): string {
  const locale = language === 'english' || language === 'hinglish' ? 'en-IN' : languageInfo(language).bcp47
  const options: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  }
  try {
    const text = new Date(iso).toLocaleString(locale, options)
    // Fallback when the browser lacks month names for this locale (prints "M11" etc.).
    if (/\bM\d{1,2}\b/.test(text)) return new Date(iso).toLocaleString('en-IN', { ...options, month: '2-digit' })
    return text
  } catch {
    return new Date(iso).toLocaleString('en-IN', options)
  }
}

function spokenTrade(trade: string): string {
  return trade.replace(/\s*\(.*?\)\s*/g, ' ').trim()
}

const FIELD_LABEL: Record<DraftField, LabelKey> = {
  worker_name: 'worker',
  employer_name: 'employer',
  trade: 'trade',
  rate_amount: 'rate',
  rate_unit: 'rateUnit',
  duration: 'duration',
  perks: 'perks',
  settlement_day: 'settlement',
}

export function fieldLabel(field: DraftField, language: Language): string {
  return label(FIELD_LABEL[field], language)
}

interface ReadbackTemplate {
  /** Full sentence; {D} duration, {T} trade, {A} amount, {U} rate unit, {S} settlement clause. */
  agreed: string
  settle: (day: string) => string
  noSettle: string
  pending: (fields: string) => string
  confirmFirst: (points: string) => string
}

const READBACK: Localized<ReadbackTemplate> = {
  hinglish: {
    agreed: 'Toh baat pakki hui: {T}, {D} ke liye, {A} rupaye {U}, {S}. Dono sehmat hain?',
    settle: (d) => `paisa ${d} ko milega`,
    noSettle: 'paisa kab milega, yeh baad mein tay hoga',
    pending: (f) => `Kuch shartein abhi baaki hain: ${f}. Kripya inhe bharein, phir sehmati dein.`,
    confirmFirst: (p) => `Pehle yeh pakka kar lein: ${p}.`,
  },
  hindi: {
    agreed: 'तो बात पक्की हुई: {T}, {D} के लिए, {A} रुपये {U}, {S}। दोनों सहमत हैं?',
    settle: (d) => `हिसाब ${d} को`,
    noSettle: 'हिसाब का दिन अभी तय नहीं',
    pending: (f) => `कुछ शर्तें अभी बाकी हैं: ${f}। कृपया इन्हें भरें, फिर सहमति दें।`,
    confirmFirst: (p) => `पहले यह पक्का कर लें: ${p}।`,
  },
  english: {
    agreed: 'So it is agreed: {T} for {D}, {A} rupees {U}, {S}. Do both of you agree?',
    settle: (d) => `paid on ${d}`,
    noSettle: 'payment day to be decided later',
    pending: (f) => `Some terms are still pending: ${f}. Please fill them in before agreeing.`,
    confirmFirst: (p) => `First, please confirm: ${p}.`,
  },
  bengali: {
    agreed: 'তাহলে কথা পাকা হলো: {D} {T}, {U} {A} টাকা, {S}। দুজনেই রাজি তো?',
    settle: (d) => `হিসাব ${d}`,
    noSettle: 'হিসাবের দিন এখনও ঠিক হয়নি',
    pending: (f) => `কিছু শর্ত এখনও বাকি: ${f}। রাজি হওয়ার আগে এগুলো পূরণ করুন।`,
    confirmFirst: (p) => `আগে এটা নিশ্চিত করুন: ${p}।`,
  },
  marathi: {
    agreed: 'तर ठरलं: {D} {T}, {U} {A} रुपये, {S}. दोघांनाही मान्य आहे का?',
    settle: (d) => `हिशोब ${d} ला`,
    noSettle: 'हिशोबाचा दिवस अजून ठरलेला नाही',
    pending: (f) => `काही अटी अजून बाकी आहेत: ${f}. संमती देण्यापूर्वी त्या भरा.`,
    confirmFirst: (p) => `आधी हे पक्के करा: ${p}.`,
  },
  gujarati: {
    agreed: 'તો વાત પાકી થઈ: {D} {T}, {U} {A} રૂપિયા, {S}. બંને સહમત છો?',
    settle: (d) => `હિસાબ ${d}`,
    noSettle: 'હિસાબનો દિવસ હજુ નક્કી નથી',
    pending: (f) => `કેટલીક શરતો હજુ બાકી છે: ${f}. સહમતિ પહેલાં ભરો.`,
    confirmFirst: (p) => `પહેલાં આ પાકું કરો: ${p}.`,
  },
  punjabi: {
    agreed: 'ਤਾਂ ਗੱਲ ਪੱਕੀ ਹੋਈ: {D} {T}, {U} {A} ਰੁਪਏ, {S}। ਦੋਵੇਂ ਸਹਿਮਤ ਹੋ?',
    settle: (d) => `ਹਿਸਾਬ ${d} ਨੂੰ`,
    noSettle: 'ਹਿਸਾਬ ਦਾ ਦਿਨ ਅਜੇ ਤੈਅ ਨਹੀਂ',
    pending: (f) => `ਕੁਝ ਸ਼ਰਤਾਂ ਅਜੇ ਬਾਕੀ ਹਨ: ${f}। ਸਹਿਮਤੀ ਤੋਂ ਪਹਿਲਾਂ ਭਰੋ।`,
    confirmFirst: (p) => `ਪਹਿਲਾਂ ਇਹ ਪੱਕਾ ਕਰੋ: ${p}।`,
  },
  tamil: {
    agreed: 'அப்படியானால் ஒப்பந்தம் உறுதி: {D} {T}, {U} {A} ரூபாய், {S}. இருவருக்கும் சம்மதமா?',
    settle: (d) => `கணக்கு ${d}`,
    noSettle: 'கணக்கு நாள் இன்னும் முடிவாகவில்லை',
    pending: (f) => `சில நிபந்தனைகள் இன்னும் நிலுவையில் உள்ளன: ${f}. ஒப்புக்கொள்வதற்கு முன் நிரப்பவும்.`,
    confirmFirst: (p) => `முதலில் இதை உறுதிப்படுத்துங்கள்: ${p}.`,
  },
  telugu: {
    agreed: 'అయితే ఒప్పందం ఖరారు: {D} {T}, {U} {A} రూపాయలు, {S}. ఇద్దరికీ సమ్మతమేనా?',
    settle: (d) => `లెక్క ${d}`,
    noSettle: 'లెక్క రోజు ఇంకా నిర్ణయం కాలేదు',
    pending: (f) => `కొన్ని షరతులు ఇంకా మిగిలి ఉన్నాయి: ${f}. ఒప్పుకునే ముందు వాటిని నింపండి.`,
    confirmFirst: (p) => `ముందుగా ఇది నిర్ధారించండి: ${p}.`,
  },
  kannada: {
    agreed: 'ಹಾಗಾದರೆ ಮಾತು ಪಕ್ಕಾ: {D} {T}, {U} {A} ರೂಪಾಯಿ, {S}. ಇಬ್ಬರಿಗೂ ಒಪ್ಪಿಗೆಯೇ?',
    settle: (d) => `ಲೆಕ್ಕ ${d}`,
    noSettle: 'ಲೆಕ್ಕದ ದಿನ ಇನ್ನೂ ನಿರ್ಧಾರವಾಗಿಲ್ಲ',
    pending: (f) => `ಕೆಲವು ಷರತ್ತುಗಳು ಇನ್ನೂ ಬಾಕಿ ಇವೆ: ${f}. ಒಪ್ಪುವ ಮೊದಲು ತುಂಬಿರಿ.`,
    confirmFirst: (p) => `ಮೊದಲು ಇದನ್ನು ಖಚಿತಪಡಿಸಿ: ${p}.`,
  },
  malayalam: {
    agreed: 'അപ്പോൾ കരാർ ഉറപ്പിച്ചു: {D} {T}, {U} {A} രൂപ, {S}. രണ്ടുപേർക്കും സമ്മതമാണോ?',
    settle: (d) => `കണക്ക് ${d}`,
    noSettle: 'കണക്ക് ദിവസം ഇനിയും തീരുമാനിച്ചിട്ടില്ല',
    pending: (f) => `ചില വ്യവസ്ഥകൾ ഇനിയും ബാക്കിയുണ്ട്: ${f}. സമ്മതിക്കുന്നതിന് മുമ്പ് പൂരിപ്പിക്കുക.`,
    confirmFirst: (p) => `ആദ്യം ഇത് ഉറപ്പാക്കുക: ${p}.`,
  },
  odia: {
    agreed: 'ତେବେ କଥା ପକ୍କା ହେଲା: {D} {T}, {U} {A} ଟଙ୍କା, {S}। ଦୁହେଁ ରାଜି ତ?',
    settle: (d) => `ହିସାବ ${d}`,
    noSettle: 'ହିସାବ ଦିନ ଏଯାଏଁ ସ୍ଥିର ହୋଇନି',
    pending: (f) => `କିଛି ସର୍ତ୍ତ ଏବେ ବି ବାକି ଅଛି: ${f}। ରାଜି ହେବା ଆଗରୁ ପୂରଣ କରନ୍ତୁ।`,
    confirmFirst: (p) => `ପ୍ରଥମେ ଏହା ନିଶ୍ଚିତ କରନ୍ତୁ: ${p}।`,
  },
  urdu: {
    agreed: 'تو بات پکی ہوئی: {D} کا {T}، {A} روپے {U}، {S}۔ دونوں راضی ہیں؟',
    settle: (d) => `حساب ${d} کو`,
    noSettle: 'حساب کا دن ابھی طے نہیں',
    pending: (f) => `کچھ شرائط ابھی باقی ہیں: ${f}۔ رضامندی سے پہلے انہیں بھریں۔`,
    confirmFirst: (p) => `پہلے یہ پکا کر لیں: ${p}۔`,
  },
  assamese: {
    agreed: "তেন্তে কথা পকা হ'ল: {D} {T}, {U} {A} টকা, {S}। দুয়োজন সন্মত নে?",
    settle: (d) => `হিচাপ ${d}`,
    noSettle: 'হিচাপৰ দিন এতিয়াও ঠিক হোৱা নাই',
    pending: (f) => `কিছুমান চৰ্ত এতিয়াও বাকী আছে: ${f}। সন্মতি দিয়াৰ আগতে পূৰণ কৰক।`,
    confirmFirst: (p) => `প্ৰথমে এইটো নিশ্চিত কৰক: ${p}।`,
  },
}

/** The readback, followed by any points the AI could not settle so both people hear them before agreeing. */
export function buildReadbackWithUnclear(draft: PactDraft, language: Language, unclear: string[], pending: DraftField[] = []): string {
  if (pending.length) {
    const fields = [...new Set([...pending, ...missingMandatory(draft)])]
    return localize(READBACK, language).confirmFirst(fields.map((field) => fieldLabel(field, language)).join(', '))
  }
  const base = buildReadback(draft, language, { names: true })
  if (unclear.length === 0 || missingMandatory(draft).length > 0) return base
  return `${base} ${localize(READBACK, language).confirmFirst(unclear.slice(0, 2).join('; '))}`
}

/**
 * The natural-language summary spoken aloud. `names` starts with who the agreement is between; `question: false`
 * drops the closing "do both agree?" (for a sealed receipt, or when a personal question follows).
 */
export function buildReadback(
  draft: PactDraft | PactContract,
  language: Language,
  opts: { question?: boolean; names?: boolean } = {},
): string {
  const text = readbackSentence(draft, language)
  // The closing question may sit before the extras ("… Dono sehmat hain? Saath mein milega: …"), so drop it wherever it is.
  const body = opts.question === false ? text.replace(/\s*[^.।۔?؟!]*[?؟]/u, '').replace(/\s+/g, ' ').trim() : text
  if (!opts.names || (!draft.worker_name && !draft.employer_name)) return body
  const who = [
    draft.worker_name ? `${fieldLabel('worker_name', language)}: ${draft.worker_name}` : null,
    draft.employer_name ? `${fieldLabel('employer_name', language)}: ${draft.employer_name}` : null,
  ]
    .filter(Boolean)
    .join(', ')
  return `${who}. ${body}`
}

function readbackSentence(draft: PactDraft | PactContract, language: Language): string {
  const template = localize(READBACK, language)
  const missing = missingMandatory(draft as PactDraft)
  if (missing.length > 0) {
    const names = missing.filter((f) => f !== 'rate_unit' || !missing.includes('rate_amount')).map((f) => fieldLabel(f, language))
    return template.pending(names.join(', '))
  }
  const settlement = draft.settlement_day && draft.settlement_day !== PENDING_TERM ? draft.settlement_day : null
  // "Shanivar" fits the sentence ("paisa Shanivar ko milega"); a phrase like "Kaam khatam hone par" does not.
  const settleClause = settlement
    ? /\s/.test(settlement.trim())
      ? `${fieldLabel('settlement_day', language)}: ${settlement}`
      : template.settle(settlement)
    : template.noSettle
  const perks = draft.perks.filter(Boolean)
  const sentence = template.agreed
    .replace('{D}', draft.duration ?? '')
    .replace('{T}', spokenTrade(draft.trade ?? ''))
    .replace('{A}', (draft.rate_amount ?? 0).toLocaleString('en-IN'))
    .replace('{U}', draft.rate_unit ? rateUnitLabel(draft.rate_unit, language) : '')
    .replace('{S}', settleClause)
    .replace(/\s+/g, ' ')
  return perks.length ? `${sentence} ${fieldLabel('perks', language)}: ${perks.join(', ')}.` : sentence
}

const AFFIRMATIVE_WORDS = [
  'haan', 'han', 'haa', 'ha', 'haanji', 'ji haan', 'yes', 'yeah', 'yep', 'ok', 'okay', 'theek hai', 'thik hai', 'theek', 'pakka',
  'manjoor', 'manzoor', 'sahi hai', 'done', 'agreed', 'bilkul', 'chalega', 'chalo', 'ho jayega', 'बिल्कुल', 'बिलकुल', 'चलेगा', 'चलो', 'हाँ', 'हां', 'हा', 'जी', 'ठीक', 'पक्का', 'मंज़ूर', 'मंजूर', 'सही',
  'हो', 'ठीक आहे', 'मान्य', 'হ্যাঁ', 'ঠিক আছে', 'রাজি', 'হয়', 'হয়', 'હા', 'બરાબર', 'મંજૂર', 'ਹਾਂ', 'ਠੀਕ ਹੈ', 'ਮਨਜ਼ੂਰ',
  'ஆமாம்', 'ஆம்', 'சரி', 'అవును', 'సరే', 'ಹೌದು', 'ಸರಿ', 'അതെ', 'ശരി', 'സമ്മതം', 'ହଁ', 'ଠିକ ଅଛି', 'ରାଜି',
  'ہاں', 'ٹھیک ہے', 'منظور', 'সন্মত',
]
const NEGATIVE_WORDS = [
  'nahi', 'nahin', 'no', 'nope', 'mat', 'नहीं', 'मत', 'नाही', 'না', 'নহয়', 'ના', 'ਨਹੀਂ', 'இல்லை', 'లేదు', 'వద్దు',
  'ಇಲ್ಲ', 'ಬೇಡ', 'ഇല്ല', 'വേണ്ട', 'ନାହିଁ', 'نہیں', 'வேண்டாம்', 'नको', 'নহয়', 'ନା', 'ਨਾ', 'nako', 'nai', 'nahin chahiye',
]

function wordPattern(words: string[]): RegExp {
  const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length)
  return new RegExp(`(^|[\\s.,!?।۔])(${escaped.join('|')})(?=$|[\\s.,!?।۔])`, 'iu')
}

const AFFIRMATIVE = wordPattern(AFFIRMATIVE_WORDS)
const NEGATIVE = wordPattern(NEGATIVE_WORDS)

export type VoiceReply = 'yes' | 'no' | null

/**
 * "No problem" phrases contain a "no" word but mean yes ("haan, koi dikkat nahi"). They are removed before the
 * yes/no check so a natural yes is not taken as a refusal; on their own they still count as yes.
 */
const NO_PROBLEM = /(koi\s+(?:dikkat|dikkath|problem|baat|pareshani|tension)\s+(?:nahi|nahin|nai)|no\s+problem|कोई\s+(?:दिक्कत|परेशानी|बात|प्रॉब्लम|समस्या)\s+नहीं)/giu

export function classifyReply(text: string): VoiceReply {
  let t = text.toLowerCase().trim()
  if (!t) return null
  if (t.search(NO_PROBLEM) >= 0) {
    t = t.replace(NO_PROBLEM, ' ').trim()
    if (!t || !NEGATIVE.test(t)) return 'yes'
  }
  if (NEGATIVE.test(t)) return 'no'
  if (AFFIRMATIVE.test(t)) return 'yes'
  return null
}
