import type { Localized } from '../../i18n/languages'
import type { RateUnit } from '../../types/pact'

export type { Localized }

export interface TradeEntry {
  key: string
  pattern: RegExp
  label: Localized
}

export const TRADES: readonly TradeEntry[] = [
  {
    key: 'painting',
    pattern: /\b(paint|painting|painter|painted|pent|pentar|penting|putai|rangai|rang rogan|distemper|vhite vash|vhitevash|polish)\b/g,
    label: { hinglish: 'Painting (Putai)', hindi: 'पुताई (पेंटिंग)', english: 'Painting', bengali: 'রং করার কাজ', marathi: 'रंगकाम', gujarati: 'રંગકામ', punjabi: 'ਰੰਗ-ਰੋਗਨ', tamil: 'வர்ணம் பூசுதல்', telugu: 'రంగులు వేయడం', kannada: 'ಬಣ್ಣ ಹಚ್ಚುವುದು', malayalam: 'പെയിന്റിംഗ്', odia: 'ରଙ୍ଗ କାମ', urdu: 'رنگائی', assamese: 'ৰং কৰা কাম' },
  },
  {
    key: 'cooking',
    pattern: /\b(khana (bana|banane|banana|banani|banva|banvana|banavana|banavane)\w*|cuk|cuking|cuked|kuk|rasoi|rasoiya|bavarchi|maharaj)\b/g,
    label: { hinglish: 'Khana Banana (Cook)', hindi: 'खाना बनाना (रसोइया)', english: 'Cooking', bengali: 'রান্না', marathi: 'स्वयंपाक', gujarati: 'રસોઈ', punjabi: 'ਖਾਣਾ ਬਣਾਉਣਾ', tamil: 'சமையல்', telugu: 'వంట', kannada: 'ಅಡುಗೆ', malayalam: 'പാചകം', odia: 'ରୋଷେଇ', urdu: 'کھانا پکانا', assamese: 'ৰন্ধা-বঢ়া' },
  },
  {
    key: 'carpentry',
    pattern: /\b(carpenter|carpentry|karapentar|karpentar|barhi|barhai|badhai|badhi|lakari|lakadi|lakri|lakdi|almari|alamari|vardrobe|cupboard|cabinets?|kaibinet|plai|plyvud|furniture|farnichar|fiting|fited|modular)\b/g,
    label: { hinglish: 'Carpentry (Badhai)', hindi: 'बढ़ईगिरी (कारपेंटरी)', english: 'Carpentry', bengali: 'ছুতোরের কাজ', marathi: 'सुतारकाम', gujarati: 'સુથારીકામ', punjabi: 'ਤਰਖਾਣਾ ਕੰਮ', tamil: 'தச்சு வேலை', telugu: 'వడ్రంగి పని', kannada: 'ಬಡಗಿ ಕೆಲಸ', malayalam: 'മരപ്പണി', odia: 'ବଢ଼େଇ କାମ', urdu: 'بڑھئی کا کام', assamese: 'কাঠমিস্ত্ৰীৰ কাম' },
  },
  {
    key: 'plumbing',
    pattern: /\b(plumber|plumbing|plambar|nal|paip|pipe|pipes|planbar|tanki|tonti|tap|drain|leaking|leakage|sink)\b/g,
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
    label: { hinglish: 'Safai (Cleaning)', hindi: 'सफ़ाई', english: 'Cleaning', bengali: 'পরিষ্কারের কাজ', marathi: 'साफसफाई', gujarati: 'સફાઈ', punjabi: 'ਸਫ਼ਾਈ', tamil: 'சுத்தம் செய்தல்', telugu: 'శుభ్రపరచడం', kannada: 'ಸ್ವಚ್ಛತೆ', malayalam: 'ശുചീകരണം', odia: 'ସଫେଇ', urdu: 'صفائی', assamese: 'চাফাই' },
  },
  {
    key: 'masonry',
    pattern: /\b(chinai|plaster|plastar|tiles?|siment|cement|mason|raj mistri|rajamistri|rajmistri|construction)\b/g,
    label: { hinglish: 'Chinai (Mason)', hindi: 'चिनाई (राजमिस्त्री)', english: 'Masonry' },
  },
  {
    key: 'driving',
    pattern: /\b(driver|draivar|driving|drive|gadi chala\w*|truck|trak|trip|tempo|lorry|lori)\b/g,
    label: { hinglish: 'Gaadi chalana (Driver)', hindi: 'गाड़ी चलाना (ड्राइवर)', english: 'Driving' },
  },
  {
    key: 'gardening',
    pattern: /\b(mali|garden|gardener|gardening|bagicha|paudhe)\b/g,
    label: { hinglish: 'Bagvani (Mali)', hindi: 'बाग़वानी (माली)', english: 'Gardening' },
  },
  {
    key: 'tailoring',
    pattern: /\b(darji|tailor|silai|stitching)\b/g,
    label: { hinglish: 'Silai (Tailor)', hindi: 'सिलाई (दर्ज़ी)', english: 'Tailoring' },
  },
  {
    key: 'care',
    pattern: /\b(babysiter|nanny|dekhbhal|dekhabhal|caretaker|care taker|nurse|nars\w*|atendant|attendant|elderly)\b/g,
    label: { hinglish: 'Dekhbhal (Caretaker)', hindi: 'देखभाल', english: 'Caregiving' },
  },
  {
    key: 'security',
    pattern: /\b(chaukidar|chovkidar|guard|gard|security)\b/g,
    label: { hinglish: 'Chaukidari (Guard)', hindi: 'चौकीदारी', english: 'Security guard' },
  },
  {
    key: 'labour',
    pattern: /\b(majdur|majadur|majaduri|majduri|labour|labourer|labor|laborer|lebar|helper|helpers|loading)\b/g,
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
    pattern: /\b(pura kam|pure kam|pura job|total|kul|theka|thika|fix|fiks|fixed|lump ?sum|vhole job|entire job|for the job|ful job|ek sath|sab mila ?ke|milakar|dono ka|sab ka|sabka|vhole (job|thing|vork)|ful vork)\b/,
  },
]

export const AGREEMENT_CUE = /\b(paka|final|fainal|thik hai|done|deal|chalega|manjur|confirmed|confirm|agred|agrid|set hai|fix|fiks)\b/

export const ADVANCE_CUE = /\b(advance|adva?ns|edava?ns|peshgi|eadvans)\b/

export const DURATION_UNITS: readonly { kind: DurationKind; pattern: RegExp }[] = [
  { kind: 'day', pattern: /^(din|dino|dinon|day|days)$/ },
  { kind: 'week', pattern: /^(hafte|hafta|hafton|vik|viks)$/ },
  { kind: 'month', pattern: /^(mahine|mahina|mahinon|month|months)$/ },
  { kind: 'year', pattern: /^(sal|year|years)$/ },
]

export type DurationKind = 'day' | 'week' | 'month' | 'year'

export const NOT_A_DURATION_AFTER = /^\s*(se\b|(ka |ki |of )?(experience|expiriens|anubhav|tajurba|purana|old|ago|pahle|pehle|chhuti|chuti|off|leave))/

export const ONGOING_CUE = /\b(regular|permanent|lagatar|jab tak|ongoing|long term|paki naukri|paki naukari|har mahine kam|hamesha ke liye)\b/

type DurationLabel = (n: string, plural: boolean) => string

function words(singular: string, plural = singular): DurationLabel {
  return (n, isPlural) => `${n} ${isPlural ? plural : singular}`
}

export const DURATION_LABELS: Record<DurationKind, Localized<DurationLabel>> = {
  day: {
    hinglish: words('din'),
    hindi: words('दिन'),
    english: words('day', 'days'),
    bengali: words('দিন'),
    marathi: words('दिवस'),
    gujarati: words('દિવસ'),
    punjabi: words('ਦਿਨ'),
    tamil: words('நாள்', 'நாட்கள்'),
    telugu: words('రోజు', 'రోజులు'),
    kannada: words('ದಿನ', 'ದಿನಗಳು'),
    malayalam: words('ദിവസം', 'ദിവസങ്ങൾ'),
    odia: words('ଦିନ'),
    urdu: words('دن'),
    assamese: words('দিন'),
  },
  week: {
    hinglish: words('hafta', 'hafte'),
    hindi: words('हफ़्ता', 'हफ़्ते'),
    english: words('week', 'weeks'),
    bengali: words('সপ্তাহ'),
    marathi: words('आठवडा', 'आठवडे'),
    gujarati: words('અઠવાડિયું', 'અઠવાડિયા'),
    punjabi: words('ਹਫ਼ਤਾ', 'ਹਫ਼ਤੇ'),
    tamil: words('வாரம்', 'வாரங்கள்'),
    telugu: words('వారం', 'వారాలు'),
    kannada: words('ವಾರ', 'ವಾರಗಳು'),
    malayalam: words('ആഴ്ച', 'ആഴ്ചകൾ'),
    odia: words('ସପ୍ତାହ'),
    urdu: words('ہفتہ', 'ہفتے'),
    assamese: words('সপ্তাহ'),
  },
  month: {
    hinglish: words('mahina', 'mahine'),
    hindi: words('महीना', 'महीने'),
    english: words('month', 'months'),
    bengali: words('মাস'),
    marathi: words('महिना', 'महिने'),
    gujarati: words('મહિનો', 'મહિના'),
    punjabi: words('ਮਹੀਨਾ', 'ਮਹੀਨੇ'),
    tamil: words('மாதம்', 'மாதங்கள்'),
    telugu: words('నెల', 'నెలలు'),
    kannada: words('ತಿಂಗಳು', 'ತಿಂಗಳುಗಳು'),
    malayalam: words('മാസം', 'മാസങ്ങൾ'),
    odia: words('ମାସ'),
    urdu: words('مہینہ', 'مہینے'),
    assamese: words('মাহ'),
  },
  year: {
    hinglish: words('saal'),
    hindi: words('साल'),
    english: words('year', 'years'),
    bengali: words('বছর'),
    marathi: words('वर्ष'),
    gujarati: words('વર્ષ'),
    punjabi: words('ਸਾਲ'),
    tamil: words('ஆண்டு', 'ஆண்டுகள்'),
    telugu: words('సంవత్సరం', 'సంవత్సరాలు'),
    kannada: words('ವರ್ಷ', 'ವರ್ಷಗಳು'),
    malayalam: words('വർഷം', 'വർഷങ്ങൾ'),
    odia: words('ବର୍ଷ'),
    urdu: words('سال'),
    assamese: words('বছৰ'),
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
  { pattern: /\b(somvar|somavar|monday)\b/, label: { hinglish: 'Somvar', hindi: 'सोमवार', english: 'Monday', bengali: 'সোমবার', marathi: 'सोमवार', gujarati: 'સોમવાર', punjabi: 'ਸੋਮਵਾਰ', tamil: 'திங்கள்', telugu: 'సోమవారం', kannada: 'ಸೋಮವಾರ', malayalam: 'തിങ്കൾ', odia: 'ସୋମବାର', urdu: 'پیر', assamese: 'সোমবাৰ' } },
  { pattern: /\b(mangalvar|mangalavar|tuesday)\b/, label: { hinglish: 'Mangalvar', hindi: 'मंगलवार', english: 'Tuesday', bengali: 'মঙ্গলবার', marathi: 'मंगळवार', gujarati: 'મંગળવાર', punjabi: 'ਮੰਗਲਵਾਰ', tamil: 'செவ்வாய்', telugu: 'మంగళవారం', kannada: 'ಮಂಗಳವಾರ', malayalam: 'ചൊവ്വ', odia: 'ମଙ୍ଗଳବାର', urdu: 'منگل', assamese: 'মংগলবাৰ' } },
  { pattern: /\b(budhvar|budhavar|vednesday)\b/, label: { hinglish: 'Budhvar', hindi: 'बुधवार', english: 'Wednesday', bengali: 'বুধবার', marathi: 'बुधवार', gujarati: 'બુધવાર', punjabi: 'ਬੁੱਧਵਾਰ', tamil: 'புதன்', telugu: 'బుధవారం', kannada: 'ಬುಧವಾರ', malayalam: 'ബുധൻ', odia: 'ବୁଧବାର', urdu: 'بدھ', assamese: 'বুধবাৰ' } },
  { pattern: /\b(guruvar|virvar|viravar|thursday)\b/, label: { hinglish: 'Guruvar', hindi: 'गुरुवार', english: 'Thursday', bengali: 'বৃহস্পতিবার', marathi: 'गुरुवार', gujarati: 'ગુરુવાર', punjabi: 'ਵੀਰਵਾਰ', tamil: 'வியாழன்', telugu: 'గురువారం', kannada: 'ಗುರುವಾರ', malayalam: 'വ്യാഴം', odia: 'ଗୁରୁବାର', urdu: 'جمعرات', assamese: 'বৃহস্পতিবাৰ' } },
  { pattern: /\b(shukravar|shukrvar|friday)\b/, label: { hinglish: 'Shukravar', hindi: 'शुक्रवार', english: 'Friday', bengali: 'শুক্রবার', marathi: 'शुक्रवार', gujarati: 'શુક્રવાર', punjabi: 'ਸ਼ੁੱਕਰਵਾਰ', tamil: 'வெள்ளி', telugu: 'శుక్రవారం', kannada: 'ಶುಕ್ರವಾರ', malayalam: 'വെള്ളി', odia: 'ଶୁକ୍ରବାର', urdu: 'جمعہ', assamese: 'শুক্ৰবাৰ' } },
  { pattern: /\b(shanivar|sanichar|saturday)\b/, label: { hinglish: 'Shanivar', hindi: 'शनिवार', english: 'Saturday', bengali: 'শনিবার', marathi: 'शनिवार', gujarati: 'શનિવાર', punjabi: 'ਸ਼ਨਿੱਚਰਵਾਰ', tamil: 'சனி', telugu: 'శనివారం', kannada: 'ಶನಿವಾರ', malayalam: 'ശനി', odia: 'ଶନିବାର', urdu: 'ہفتہ', assamese: 'শনিবাৰ' } },
  { pattern: /\b(ravivar|itvar|itavar|etvar|sunday)\b/, label: { hinglish: 'Ravivar', hindi: 'रविवार', english: 'Sunday', bengali: 'রবিবার', marathi: 'रविवार', gujarati: 'રવિવાર', punjabi: 'ਐਤਵਾਰ', tamil: 'ஞாயிறு', telugu: 'ఆదివారం', kannada: 'ಭಾನುವಾರ', malayalam: 'ഞായർ', odia: 'ରବିବାର', urdu: 'اتوار', assamese: 'দেওবাৰ' } },
]

export const SETTLEMENT_CUE = /\b(hisab|payment|pement|paisa|paise|pay|paid|bhugtan|salary|tana?khva?h|clear|settle|chukta|milega|milegi|denge|dunga|dungi)\b/

export const EVERY_CUE = /\b(har|every|each|hamesha)\s*$/

export const SETTLEMENT_PATTERNS: readonly { pattern: RegExp; label: Localized }[] = [
  {
    pattern: /\b(roj sham|har sham|sham ko hisab|sham ko roj hisab|daily hisab|each evening|paid every evening|hisab roj sham|rojana hisab|roj ka roj|roj ka hisab|daily payment|same day|every evening|din ke ant)\b/,
    label: { hinglish: 'Roz shaam (rozana)', hindi: 'रोज़ शाम', english: 'Every evening (daily)' },
  },
  {
    pattern: /\b(kam khatam|kam khatm|kam ke bad|kam pura hone|kam hone ke bad|end of the job|after the job|job is done|on completion|after completion|kam hone par|kam hone ke bad|kam pura hone par|vork is finished|vork is done|job is finished|after the vork|after vork|delivery pe|delivery par|vork is done)\b/,
    label: { hinglish: 'Kaam khatam hone par', hindi: 'काम पूरा होने पर', english: 'On job completion' },
  },
  {
    pattern: /\b(mahine ke (ant|akhir|end)|mahina khatam|end of (the )?month|month end)\b/,
    label: { hinglish: 'Mahine ke aakhir mein', hindi: 'महीने के आख़िर में', english: 'End of the month' },
  },
  {
    pattern: /\b(har hafte|hafte ke ant|weekly|vikly|pay every vik|every vik|har vik|each vik)\b/,
    label: { hinglish: 'Har hafte', hindi: 'हर हफ़्ते', english: 'Every week' },
  },
]

export const MONTH_DATE = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of every month|of each month|of the month|tarikh|date)\b/

export const MONTH_DATE_LABEL: Localized<(n: number) => string> = {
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
    pattern: /\b(khana (bhi )?(milega|denge|dege|dunga|dungi|free|ghar ka|yahin|ham denge|hum denge|mai dunga|main dunga)|khana (bhi|aur)\b|dopahar ka khana|fud and|fud (vil be|is) (provided|included|given)|lunch|bhojan|meals?|free food|food (vil be|is) (provided|included|given))\b/,
    label: { hinglish: 'Khana milega', hindi: 'खाना मिलेगा', english: 'Meals included' },
  },
  {
    key: 'tea',
    pattern: /\b(chai|chay|nashta|nasta|tea|breakfast)\b/,
    label: { hinglish: 'Chai-nashta', hindi: 'चाय-नाश्ता', english: 'Tea & breakfast' },
  },
  {
    key: 'travel',
    pattern: /\b((ana jana|ane jane) (ka )?kiraya|kiraya|bus ka kiraya|auto ka kiraya|travel|conveyance|petrol|dijal|diesel|tol|toll)\b/,
    label: { hinglish: 'Aane-jaane ka kiraya', hindi: 'आने-जाने का किराया', english: 'Travel allowance' },
  },
  {
    key: 'materials',
    pattern: /\bsaman (?:ap|aap) le \w+|\b(saman|material|mal|paint|lakari|lakadi|lakri|lakdi|plai|plyvud|vud)\b[^.]{0,30}?\b(hamara|hamari|hamare|apa?ka|apa?ki|apa?ke|ap ka|ap ki|ours|yours|ve vil provide|you vil provide|malik ka)\b/,
    label: { hinglish: 'Saamaan employer dega', hindi: 'सामान मालिक देगा', english: 'Materials by employer' },
  },
  {
    key: 'stay',
    pattern: /\b(raha?ne ki jagah|reha?ne ki jagah|rahane ki jagah|rehane ki jagah|and stay\b|kamra (bhi )?milega|room (bhi )?milega|acomodation|accommodation|room vil be provided|a room)\b/,
    label: { hinglish: 'Rehne ki jagah', hindi: 'रहने की जगह', english: 'Accommodation' },
  },
  {
    key: 'bonus',
    pattern: /\b(bonus|bonas|divali bonus|inam)\b/,
    label: { hinglish: 'Bonus / Inaam', hindi: 'बोनस / इनाम', english: 'Bonus' },
  },
  {
    key: 'overtime',
    pattern: /\b(overtime|ova?ra?taim|over time|extra ghante)\b/,
    label: { hinglish: 'Overtime alag se', hindi: 'ओवरटाइम अलग से', english: 'Overtime paid extra' },
  },
]

export const LEAVE_CUE = /\b(chhuti|chuti|chhutiyan|leaves?|days? off|vik off)\b|(?<=(?:day|var) )off\b/g

export const LEAVE_LABEL: Localized<(count: number | null, perMonth: boolean, weekday: string | null) => string> = {
  hinglish: (count, perMonth, weekday) =>
    weekday ? `${weekday} chhutti` : count ? `${count} chhutti${perMonth ? ' / mahina' : ''}` : 'Chhutti milegi',
  hindi: (count, perMonth, weekday) =>
    weekday ? `${weekday} छुट्टी` : count ? `${count} छुट्टी${perMonth ? ' / महीना' : ''}` : 'छुट्टी मिलेगी',
  english: (count, perMonth, weekday) =>
    weekday ? `${weekday} off` : count ? `${count} ${count === 1 ? 'day' : 'days'} off${perMonth ? ' / month' : ''}` : 'Paid leave',
}

export const ADVANCE_LABEL: Localized<(amount: number) => string> = {
  hinglish: (a) => `Advance ₹${a.toLocaleString('en-IN')}`,
  hindi: (a) => `एडवांस ₹${a.toLocaleString('en-IN')}`,
  english: (a) => `Advance ₹${a.toLocaleString('en-IN')}`,
}

export const NEGATION_AFTER = /^[^.]{0,18}\b(nahi|nahin|nhi|na milega|no|not|mat)\b/
export const NEGATION_BEFORE = /\b(no|not|vithout|bina|von t|vont|dont|don t)\s+(\w+\s+)?$/

export const WORKER_CUES = /\b(pentar|painter|carpenter|karapentar|karpentar|mistri|karigar|kam kara?ta|kam kara?ti|kam kar raha|kam kara?unga|kam kara?ungi|cuk|cuking|plumber|plambar|electrician|driver|draivar|mali|majdur|helper|labour|i do)\b/g

export const EMPLOYER_CUES = /\b(malik|mera flat|mera ghar|my flat|my house|my home|hamara ghar|hamen|humen|hamein|humein|kara?vani|kara?vana|kara?vane|banvana|banvani|banavana|banavani|ovner|seth|ve nid|i nid|mujhe)\b/g

export const NAME_STOPWORDS = new Set([
  'han', 'haan', 'ha', 'thik', 'acha', 'namaste', 'namaskar', 'hello', 'hi', 'okay', 'ok', 'yes', 'no', 'nahi', 'ji',
  'sahab', 'sab', 'bhaiya', 'bhai', 'didi', 'main', 'mai', 'me', 'ham', 'hum', 'ap', 'aap', 'toh', 'to', 'bas', 'kal',
  'aj', 'chalo', 'are', 'arey', 'sir', 'madam', 'yah', 'yeh', 'ye', 'vo', 'a', 'an', 'the', 'employer', 'worker',
  'malik', 'karigar', 'mistri', 'here', 'also', 'from', 'going', 'not', 'very', 'just', 'brother', 'sister', 'hai',
  'hun', 'hu', 'abhi', 'bhi', 'ek', 'kya', 'kaun', 'is', 'mera', 'meri', 'apka', 'theek', 'accha',
  // Folded forms of Devanagari replies and fillers (नहीं → nahin, हाँ → han, अच्छा → acha, ठीक → thik).
  'helo', 'gud', 'pranam', 'ram', 'bhabhi', 'namaste', 'sory', 'halvai', 'velder', 'welder', 'halwai', 'mrs', 'mr', 'ms', 'shri', 'smt', 'shrimati', 'dhobi', 'planbar', 'sveper', 'nars', 'nahin', 'nhi', 'nai', 'mat', 'haji', 'jarur', 'bilkul', 'sahib', 'saheb', 'babuji', 'seth', 'thekedar', 'bas', 'chaliye',
])

export const HONORIFIC_LATIN = /^(mr|mrs|ms|shri|smt|shrimati)\.?$/i

/* ---------- Other Indian languages (matched in their own scripts) ---------- */

/** Builds a Unicode-aware whole-word matcher (JS \b only understands ASCII letters). */
function nativeWords(words: readonly string[]): RegExp {
  const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length)
  return new RegExp(`(?<![\\p{L}\\p{M}])(?:${escaped.join('|')})`, 'u')
}

/** Rupee words by script, matched as word prefixes so inflections like ரூபாய்க்கு still count. */
export const NATIVE_CURRENCY_STEMS: readonly string[] = [
  'টাকা', 'টকা', 'ৰুপী', 'રૂપિય', 'રૂ', 'ਰੁਪਏ', 'ਰੁਪਈ', 'ਰੁਪਿਆ', 'ரூபாய', 'ரூ', 'రూపాయ', 'రూ', 'ರೂಪಾಯ', 'ರೂ',
  'രൂപ', 'ଟଙ୍କା', 'ଟଙ୍କ', 'روپے', 'روپی', 'روپئے',
]

export const NATIVE_UNIT_CUES: readonly { unit: RateUnit; pattern: RegExp }[] = [
  {
    unit: 'per_day',
    pattern: nativeWords([
      'প্রতিদিন', 'দৈনিক', 'রোজ', 'দিনে', 'રોજ', 'દૈનિક', 'દિવસના', 'ਰੋਜ਼', 'ਰੋਜ', 'ਦਿਹਾੜੀ', 'ਦਿਨ ਦੇ', 'நாளுக்கு', 'தினமும்',
      'தினக்கூலி', 'ఒక్క రోజుకు', 'రోజుకు', 'రోజుకి', 'రోజువారీ', 'ದಿನಕ್ಕೆ', 'ದಿನಗೂಲಿ', 'ദിവസേന', 'ദിവസക്കൂലി', 'ദിവസത്തിന്',
      'ଦିନକୁ', 'ଦୈନିକ', 'روزانہ', 'روز', 'دیہاڑی',
    ]),
  },
  {
    unit: 'per_month',
    pattern: nativeWords([
      'মাসে', 'মাসিক', 'মাহে', 'দৰমহা', 'মহিনে', 'મહિને', 'મહિનાના', 'માસિક', 'પગાર', 'ਮਹੀਨੇ', 'ਤਨਖ਼ਾਹ', 'ਤਨਖਾਹ', 'மாதம்',
      'மாதத்திற்கு', 'சம்பளம்', 'నెలకు', 'జీతం', 'ತಿಂಗಳಿಗೆ', 'ಸಂಬಳ', 'മാസം', 'ശമ്പളം', 'ମାସକୁ', 'ଦରମା', 'ماہانہ', 'مہینے',
      'تنخواہ',
    ]),
  },
  {
    unit: 'fixed_job',
    pattern: nativeWords([
      'পুরো কাজ', 'চুক্তিতে', 'গোটেই কাম', 'ঠিকা', 'આખા કામ', 'ઉચ્ચક', 'ਪੂਰੇ ਕੰਮ', 'ਠੇਕਾ', 'முழு வேலை', 'மொத்தம்',
      'మొత్తం పని', 'కాంట్రాక్ట్', 'ಪೂರ್ತಿ ಕೆಲಸ', 'ಗುತ್ತಿಗೆ', 'മുഴുവൻ ജോലി', 'ପୁରା କାମ', 'ଠିକା', 'پورے کام', 'ٹھیکہ', 'ٹھیکے',
    ]),
  },
]

export const NATIVE_AGREEMENT = nativeWords([
  'পাকা', 'পকা', 'ঠিক আছে', 'রাজি', 'પાકું', 'બરાબર', 'ਪੱਕਾ', 'ਠੀਕ', 'சரி', 'உறுதி', 'సరే', 'ఖరారు', 'ಸರಿ', 'ಪಕ್ಕಾ', 'ശരി',
  'ഉറപ്പ്', 'ପକ୍କା', 'ଠିକ', 'پکا', 'ٹھیک', 'منظور',
])

export const NATIVE_DURATION_STEMS: readonly { kind: DurationKind; stems: readonly string[] }[] = [
  { kind: 'day', stems: ['দিন', 'দিবস', 'દિવસ', 'ਦਿਨ', 'நாள்', 'நாட்க', 'நாள', 'రోజు', 'రోజుల', 'ದಿನ', 'ദിവസ', 'ଦିନ', 'دن'] },
  { kind: 'week', stems: ['সপ্তাহ', 'અઠવાડિ', 'ਹਫ਼ਤ', 'ਹਫਤ', 'வார', 'వార', 'ವಾರ', 'ആഴ്ച', 'ସପ୍ତାହ', 'ہفت'] },
  { kind: 'month', stems: ['মাস', 'মাহ', 'મહિન', 'ਮਹੀਨ', 'மாத', 'నెల', 'ತಿಂಗಳ', 'മാസ', 'ମାସ', 'مہین'] },
  { kind: 'year', stems: ['বছর', 'বছৰ', 'વર્ષ', 'ਸਾਲ', 'ஆண்டு', 'வருட', 'సంవత్సర', 'ವರ್ಷ', 'വർഷ', 'ବର୍ଷ', 'سال'] },
]
