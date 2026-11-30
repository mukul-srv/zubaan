import type { Language, RateUnit } from '../../types/pact'

/** Localized label triple. Patterns below operate on folded, transliterated text. */
export type Localized = Record<Language, string>

export interface TradeEntry {
  key: string
  pattern: RegExp
  label: Localized
}

export const TRADES: readonly TradeEntry[] = [
  {
    key: 'painting',
    pattern: /\b(paint|painting|painter|painted|pent|pentar|penting|putai|rangai|rang rogan|distemper|vhite vash|vhitevash|polish)\b/g,
    label: { hinglish: 'Painting (Putai)', hindi: 'पुताई (पेंटिंग)', english: 'Painting' },
  },
  {
    key: 'cooking',
    pattern: /\b(khana (bana|banane|banana|banani|banva|banvana|banavana|banavane)\w*|cuk|cuking|cuked|kuk|rasoi|rasoiya|bavarchi|maharaj)\b/g,
    label: { hinglish: 'Khana Banana (Cook)', hindi: 'खाना बनाना (रसोइया)', english: 'Cooking' },
  },
  {
    key: 'carpentry',
    pattern: /\b(carpenter|carpentry|karapentar|karpentar|barhi|barhai|badhai|badhi|lakari|lakadi|lakri|lakdi|almari|alamari|vardrobe|cupboard|cabinets?|kaibinet|plai|plyvud|furniture|farnichar|fiting|fited|modular)\b/g,
    label: { hinglish: 'Carpentry (Badhai)', hindi: 'बढ़ईगिरी (कारपेंटरी)', english: 'Carpentry' },
  },
  {
    key: 'plumbing',
    pattern: /\b(plumber|plumbing|plambar|nal|paip|pipe|pipes|tanki|tonti)\b/g,
    label: { hinglish: 'Plumbing (Nal ka kaam)', hindi: 'प्लंबिंग (नल का काम)', english: 'Plumbing' },
  },
  {
    key: 'electrical',
    pattern: /\b(electrician|ilektrishiyan|bijali|bijli|viring|vairing|svich|electrical)\b/g,
    label: { hinglish: 'Bijli ka kaam (Electrician)', hindi: 'बिजली का काम', english: 'Electrical work' },
  },
  {
    key: 'cleaning',
    pattern: /\b(safai|jharu|jhadu|pocha|pochha|bartan|cleaning|clean|kamvali)\b/g,
    label: { hinglish: 'Safai (Cleaning)', hindi: 'सफ़ाई', english: 'Cleaning' },
  },
  {
    key: 'masonry',
    pattern: /\b(chinai|plaster|plastar|tiles?|siment|cement|mason|raj mistri|construction)\b/g,
    label: { hinglish: 'Chinai (Mason)', hindi: 'चिनाई (राजमिस्त्री)', english: 'Masonry' },
  },
  {
    key: 'driving',
    pattern: /\b(driver|draivar|driving|gadi chala\w*)\b/g,
    label: { hinglish: 'Gaadi chalana (Driver)', hindi: 'गाड़ी चलाना (ड्राइवर)', english: 'Driving' },
  },
  {
    key: 'gardening',
    pattern: /\b(mali|garden|gardening|bagicha|paudhe)\b/g,
    label: { hinglish: 'Bagvani (Mali)', hindi: 'बाग़वानी (माली)', english: 'Gardening' },
  },
  {
    key: 'tailoring',
    pattern: /\b(darji|tailor|silai|stitching)\b/g,
    label: { hinglish: 'Silai (Tailor)', hindi: 'सिलाई (दर्ज़ी)', english: 'Tailoring' },
  },
  {
    key: 'care',
    pattern: /\b(babysiter|nanny|dekhbhal|dekhabhal|caretaker|care taker)\b/g,
    label: { hinglish: 'Dekhbhal (Caretaker)', hindi: 'देखभाल', english: 'Caregiving' },
  },
  {
    key: 'security',
    pattern: /\b(chaukidar|chovkidar|guard|gard|security)\b/g,
    label: { hinglish: 'Chaukidari (Guard)', hindi: 'चौकीदारी', english: 'Security guard' },
  },
  {
    key: 'labour',
    pattern: /\b(majdur|majadur|labour|labor|lebar|helper|loading)\b/g,
    label: { hinglish: 'Mazdoori (Labour)', hindi: 'मज़दूरी', english: 'General labour' },
  },
]

export const CURRENCY = /^(rs|rupaye|rupae|rupay|rupaya|rupaiya|rupiya|rupis|rupi|rupe|inr|rupe)$/

export const UNIT_CUES: readonly { unit: RateUnit; pattern: RegExp }[] = [
  {
    unit: 'per_day',
    pattern: /\b(roj|rojana|rojna|dihadi|dehadi|dihari|daily|per day|a day|each day|prati din|har din|din ka|din ke|ek din ka)\b/,
  },
  {
    unit: 'per_month',
    pattern: /\b(mahine|mahina|mahavar|monthly|per month|a month|every month|tana?khva?h|tankha|salary)\b/,
  },
  {
    unit: 'fixed_job',
    pattern: /\b(pura kam|pure kam|pura job|total|kul|theka|thika|fix|fiks|fixed|lump ?sum|vhole job|entire job|for the job|ful job|ek sath|sab mila ?ke|milakar)\b/,
  },
]

export const AGREEMENT_CUE = /\b(paka|final|fainal|thik hai|done|deal|chalega|manjur|confirmed|confirm|agred|set hai|fix|fiks)\b/

export const ADVANCE_CUE = /\b(advance|adva?ns|edava?ns|peshgi)\b/

export const DURATION_UNITS: readonly { kind: DurationKind; pattern: RegExp }[] = [
  { kind: 'day', pattern: /^(din|dino|dinon|day|days)$/ },
  { kind: 'week', pattern: /^(hafte|hafta|hafton|vik|viks)$/ },
  { kind: 'month', pattern: /^(mahine|mahina|mahinon|month|months)$/ },
  { kind: 'year', pattern: /^(sal|year|years)$/ },
]

export type DurationKind = 'day' | 'week' | 'month' | 'year'

export const NOT_A_DURATION_AFTER = /^\s*(ka |ki |se |of )?(experience|expiriens|anubhav|tajurba|purana|old|ago|pahle|pehle|chhuti|chuti|off|leave)/

export const ONGOING_CUE = /\b(regular|permanent|lagatar|jab tak|ongoing|long term|pakki naukri|har mahine kam)\b/

export const DURATION_LABELS: Record<DurationKind, Record<Language, (n: string, plural: boolean) => string>> = {
  day: {
    hinglish: (n) => `${n} din`,
    hindi: (n) => `${n} दिन`,
    english: (n, plural) => `${n} ${plural ? 'days' : 'day'}`,
  },
  week: {
    hinglish: (n, plural) => `${n} ${plural ? 'hafte' : 'hafta'}`,
    hindi: (n, plural) => `${n} ${plural ? 'हफ़्ते' : 'हफ़्ता'}`,
    english: (n, plural) => `${n} ${plural ? 'weeks' : 'week'}`,
  },
  month: {
    hinglish: (n, plural) => `${n} ${plural ? 'mahine' : 'mahina'}`,
    hindi: (n, plural) => `${n} ${plural ? 'महीने' : 'महीना'}`,
    english: (n, plural) => `${n} ${plural ? 'months' : 'month'}`,
  },
  year: {
    hinglish: (n) => `${n} saal`,
    hindi: (n) => `${n} साल`,
    english: (n, plural) => `${n} ${plural ? 'years' : 'year'}`,
  },
}

export const ONGOING_LABEL: Localized = {
  hinglish: 'Lagatar (mahina-dar-mahina)',
  hindi: 'लगातार (महीने-दर-महीने)',
  english: 'Ongoing (month-to-month)',
}

export interface WeekdayEntry {
  pattern: RegExp
  label: Localized
}

export const WEEKDAYS: readonly WeekdayEntry[] = [
  { pattern: /\b(somvar|somavar|monday)\b/, label: { hinglish: 'Somvar', hindi: 'सोमवार', english: 'Monday' } },
  { pattern: /\b(mangalvar|mangalavar|tuesday)\b/, label: { hinglish: 'Mangalvar', hindi: 'मंगलवार', english: 'Tuesday' } },
  { pattern: /\b(budhvar|budhavar|vednesday)\b/, label: { hinglish: 'Budhvar', hindi: 'बुधवार', english: 'Wednesday' } },
  { pattern: /\b(guruvar|virvar|viravar|thursday)\b/, label: { hinglish: 'Guruvar', hindi: 'गुरुवार', english: 'Thursday' } },
  { pattern: /\b(shukravar|shukrvar|friday)\b/, label: { hinglish: 'Shukravar', hindi: 'शुक्रवार', english: 'Friday' } },
  { pattern: /\b(shanivar|sanichar|saturday)\b/, label: { hinglish: 'Shanivar', hindi: 'शनिवार', english: 'Saturday' } },
  { pattern: /\b(ravivar|itvar|itavar|etvar|sunday)\b/, label: { hinglish: 'Ravivar', hindi: 'रविवार', english: 'Sunday' } },
]

export const SETTLEMENT_CUE = /\b(hisab|payment|pement|paisa|paise|pay|paid|bhugtan|salary|tana?khva?h|clear|settle|chukta|milega|milegi|denge|dunga|dungi)\b/

export const EVERY_CUE = /\b(har|every|each|hamesha)\s*$/

export const SETTLEMENT_PATTERNS: readonly { pattern: RegExp; label: Localized }[] = [
  {
    pattern: /\b(roj sham|har sham|sham ko hisab|rojana hisab|roj ka roj|roj ka hisab|daily payment|same day|every evening|din ke ant)\b/,
    label: { hinglish: 'Roz shaam (rozana)', hindi: 'रोज़ शाम', english: 'Every evening (daily)' },
  },
  {
    pattern: /\b(kam khatam|kam khatm|kam ke bad|kam pura hone|kam hone ke bad|end of the job|after the job|job is done|on completion)\b/,
    label: { hinglish: 'Kaam khatam hone par', hindi: 'काम पूरा होने पर', english: 'On job completion' },
  },
  {
    pattern: /\b(mahine ke ant|mahine ke akhir|mahina khatam|end of (the )?month|month end)\b/,
    label: { hinglish: 'Mahine ke aakhir mein', hindi: 'महीने के आख़िर में', english: 'End of the month' },
  },
  {
    pattern: /\b(har hafte|hafte ke ant|weekly|every vik|har vik|each vik)\b/,
    label: { hinglish: 'Har hafte', hindi: 'हर हफ़्ते', english: 'Every week' },
  },
]

export const MONTH_DATE = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of every month|of each month|of the month|tarikh|date)\b/

export const MONTH_DATE_LABEL: Record<Language, (n: number) => string> = {
  hinglish: (n) => `Har mahine ki ${n} tareekh`,
  hindi: (n) => `हर महीने की ${n} तारीख`,
  english: (n) => `${n}${ordinalSuffix(n)} of every month`,
}

function ordinalSuffix(n: number): string {
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 13) return 'th'
  return ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'
}

export interface PerkEntry {
  key: string
  pattern: RegExp
  label: Localized
}

export const PERKS: readonly PerkEntry[] = [
  {
    key: 'meals',
    pattern: /\b(khana (bhi )?(milega|denge|dege|dunga|dungi|free|ghar ka|yahin)|dopahar ka khana|lunch|bhojan|meals?|free food)\b/,
    label: { hinglish: 'Khana milega', hindi: 'खाना मिलेगा', english: 'Meals included' },
  },
  {
    key: 'tea',
    pattern: /\b(chai|chay|nashta|nasta|tea|breakfast)\b/,
    label: { hinglish: 'Chai-nashta', hindi: 'चाय-नाश्ता', english: 'Tea & breakfast' },
  },
  {
    key: 'travel',
    pattern: /\b(ana jana|ane jane|kiraya|bus ka kiraya|auto ka kiraya|travel|conveyance|petrol)\b/,
    label: { hinglish: 'Aane-jaane ka kiraya', hindi: 'आने-जाने का किराया', english: 'Travel allowance' },
  },
  {
    key: 'materials',
    pattern: /\b(saman|material|mal|paint|lakari|lakadi|lakri|lakdi|plai|plyvud|vud)\b[^.]{0,30}?\b(hamara|hamari|hamare|apa?ka|apa?ki|apa?ke|ap ka|ap ki|ours|yours|ve vil provide|you vil provide|malik ka)\b/,
    label: { hinglish: 'Saamaan employer dega', hindi: 'सामान मालिक देगा', english: 'Materials by employer' },
  },
  {
    key: 'stay',
    pattern: /\b(rahne ki jagah|rehne ki jagah|kamra milega|room milega|acomodation)\b/,
    label: { hinglish: 'Rehne ki jagah', hindi: 'रहने की जगह', english: 'Accommodation' },
  },
  {
    key: 'bonus',
    pattern: /\b(bonus|divali bonus|inam)\b/,
    label: { hinglish: 'Bonus / Inaam', hindi: 'बोनस / इनाम', english: 'Bonus' },
  },
  {
    key: 'overtime',
    pattern: /\b(overtime|ovartaim|over time|extra ghante)\b/,
    label: { hinglish: 'Overtime alag se', hindi: 'ओवरटाइम अलग से', english: 'Overtime paid extra' },
  },
]

export const LEAVE_CUE = /\b(chhuti|chuti|chhutiyan|leaves?|days? off|vik off)\b/g

export const LEAVE_LABEL: Record<Language, (count: number | null, perMonth: boolean, weekday: string | null) => string> = {
  hinglish: (count, perMonth, weekday) =>
    weekday ? `${weekday} chhutti` : count ? `${count} chhutti${perMonth ? ' / mahina' : ''}` : 'Chhutti milegi',
  hindi: (count, perMonth, weekday) =>
    weekday ? `${weekday} छुट्टी` : count ? `${count} छुट्टी${perMonth ? ' / महीना' : ''}` : 'छुट्टी मिलेगी',
  english: (count, perMonth, weekday) =>
    weekday ? `${weekday} off` : count ? `${count} ${count === 1 ? 'day' : 'days'} off${perMonth ? ' / month' : ''}` : 'Paid leave',
}

export const ADVANCE_LABEL: Record<Language, (amount: number) => string> = {
  hinglish: (a) => `Advance ₹${a.toLocaleString('en-IN')}`,
  hindi: (a) => `एडवांस ₹${a.toLocaleString('en-IN')}`,
  english: (a) => `Advance ₹${a.toLocaleString('en-IN')}`,
}

export const NEGATION_AFTER = /^[^.]{0,18}\b(nahi|nahin|nhi|na milega|no|not|mat)\b/
export const NEGATION_BEFORE = /\b(no|not|vithout|bina)\s+$/

export const WORKER_CUES = /\b(pentar|painter|carpenter|karapentar|karpentar|mistri|karigar|kam kara?ta|kam kara?ti|kam kar raha|kam kara?unga|kam kara?ungi|cuk|cuking|plumber|plambar|electrician|driver|draivar|mali|majdur|helper|labour|i do)\b/g

export const EMPLOYER_CUES = /\b(malik|mera flat|mera ghar|my flat|my house|my home|hamara ghar|hamen|humen|hamein|humein|kara?vani|kara?vana|kara?vane|banvana|banvani|banavana|banavani|ovner|seth|ve nid|i nid|mujhe)\b/g

export const NAME_STOPWORDS = new Set([
  'han', 'haan', 'ha', 'thik', 'acha', 'namaste', 'namaskar', 'hello', 'hi', 'okay', 'ok', 'yes', 'no', 'nahi', 'ji',
  'sahab', 'sab', 'bhaiya', 'bhai', 'didi', 'main', 'mai', 'me', 'ham', 'hum', 'ap', 'aap', 'toh', 'to', 'bas', 'kal',
  'aj', 'chalo', 'are', 'arey', 'sir', 'madam', 'yah', 'yeh', 'ye', 'vo', 'a', 'an', 'the', 'employer', 'worker',
  'malik', 'karigar', 'mistri', 'here', 'also', 'from', 'going', 'not', 'very', 'just', 'brother', 'sister', 'hai',
  'hun', 'hu', 'abhi', 'bhi', 'ek', 'kya', 'kaun', 'is', 'mera', 'meri', 'apka', 'theek', 'accha',
])

export const HONORIFIC_LATIN = /^(mr|mrs|ms|shri|smt|shrimati)\.?$/i
