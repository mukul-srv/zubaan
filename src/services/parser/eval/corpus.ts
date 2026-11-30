import type { RateUnit } from '../../../types/pact'

/**
 * Labelled hiring conversations for measuring the offline rule parser (heuristic.ts).
 *
 * Every expectation was written by hand from the transcript BEFORE the parser was run on it, as a careful human
 * would fill the agreement in. Expectations must never be edited to make the parser pass; only the canonical
 * *format* of a label may be corrected (e.g. "3 din" vs "3 days" for the item's language). Values use the
 * parser's canonical labels (dictionaries.ts): trade labels, "<n> din/दिन/days" durations, perk labels including
 * leave ("Ravivar chhutti", "2 chhutti / mahina") and advance ("Advance ₹2,000"), and settlement labels.
 *
 * Conventions:
 * - trade: the dictionary's canonical label, or null when the trade has no dictionary entry (welding, AC repair,
 *   laundry). A null there means "should not be labelled as some other trade".
 * - duration: null unless a length of work (or "regular / permanent / long term" for monthly jobs) was said.
 * - perks: everything the employer gives besides the wage, including advance and leave. Negated perks are absent.
 * - names: as a person would write them; Devanagari names stay in Devanagari. Titles (Mrs., मिसेज़) are kept.
 */

export type EvalLanguage = 'hinglish' | 'hindi' | 'english'

export interface Expected {
  worker_name: string | null
  employer_name: string | null
  trade: string | null
  rate_amount: number
  rate_unit: RateUnit
  duration: string | null
  perks: string[]
  settlement_day: string | null
}

export type EvalTag =
  | 'haggle'
  | 'advance'
  | 'negated-perk'
  | 'words-number'
  | 'digits'
  | 'unknown-trade'
  | 'distractor-number'
  | 'lowercase'
  | 'no-names'
  | 'address-names'

export interface EvalItem {
  id: string
  language: EvalLanguage
  transcript: string
  expected: Expected
  tags?: EvalTag[]
}

export const CORPUS: readonly EvalItem[] = [
  /* ------------------------------ Hinglish (romanised speech-to-text) ------------------------------ */
  {
    id: 'h01',
    language: 'hinglish',
    transcript:
      'namaste bhaiya mera naam vikram hai ghar ki putai karwani hai teen kamre hain. haan sahab main painter hoon naam suresh hai. ' +
      'kitne din lagenge. chaar din lagenge sahab. roz ka kitna loge. roz ka hazaar rupaye. bahut zyada hai saat sau chalega. ' +
      'nahi sahab aath sau roz ka kar do. theek hai aath sau rupaye roz pakka. chai bhi milegi. hisaab shanivar ko kar dena',
    expected: {
      worker_name: 'Suresh',
      employer_name: 'Vikram',
      trade: 'Painting (Putai)',
      rate_amount: 800,
      rate_unit: 'per_day',
      duration: '4 din',
      perks: ['Chai-nashta'],
      settlement_day: 'Shanivar',
    },
    tags: ['haggle', 'words-number', 'lowercase'],
  },
  {
    id: 'h02',
    language: 'hinglish',
    transcript:
      'bathroom ka nal tapak raha hai aur kitchen ki pipe bhi badalni hai. ho jayega ji. pure kaam ka kitna lagega. ' +
      'pure kaam ka do hazaar lagega saman aapka. dedh hazaar kar lo. chalo atthara sau final. theek hai atthara sau pakka. ' +
      'paisa kaam khatam hone par dunga. aaj hi ho jayega ek din ka kaam hai',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Plumbing (Nal ka kaam)',
      rate_amount: 1800,
      rate_unit: 'fixed_job',
      duration: '1 din',
      perks: ['Saamaan employer dega'],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'words-number', 'no-names', 'lowercase'],
  },
  {
    id: 'h03',
    language: 'hinglish',
    transcript:
      'didi main kamla hoon khana banane ka kaam karti hoon. accha kamla main mrs verma. subah shaam do time khana banana hai. ' +
      'mahine ka kitna logi. saat hazaar mahina. chhe hazaar de dungi. theek hai didi saadhe chhe hazaar mein kar lo. ' +
      'chalo saadhe chhe hazaar mahine ka pakka. do hazaar advance abhi le lo. tankhwah har mahine 5 tarikh ko milegi. ravivar ko chhutti rahegi',
    expected: {
      worker_name: 'Kamla',
      employer_name: 'Mrs. Verma',
      trade: 'Khana Banana (Cook)',
      rate_amount: 6500,
      rate_unit: 'per_month',
      duration: null,
      perks: ['Advance ₹2,000', 'Ravivar chhutti'],
      settlement_day: 'Har mahine ki 5 tareekh',
    },
    tags: ['haggle', 'advance', 'words-number', 'lowercase'],
  },
  {
    id: 'h04',
    language: 'hinglish',
    transcript:
      'bhai sahab bedroom mein almari banwani hai. main carpenter hoon naam salim. lakdi aapki rahegi. pure kaam ka kitna. ' +
      'pandrah hazaar lagenge. barah hazaar mein karo. terah hazaar final kar lo sahab. theek hai terah hazaar pakka. ' +
      'paanch din mein kaam khatam karunga. paisa kaam khatam hone ke baad milega',
    expected: {
      worker_name: 'Salim',
      employer_name: null,
      trade: 'Carpentry (Badhai)',
      rate_amount: 13000,
      rate_unit: 'fixed_job',
      duration: '5 din',
      perks: ['Saamaan employer dega'],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'words-number', 'lowercase'],
  },
  {
    id: 'h05',
    language: 'hinglish',
    transcript:
      'electrician bhaiya puri wiring check karni hai aur do naye switch board lagane hain. kitne din. do din lagega. ' +
      'roz ka kitna. roz ka barah sau. hazaar mein karo. gyarah sau final. theek hai gyarah sau roz ka pakka. ' +
      'chai nashta milega. hisaab roz shaam ko kar denge',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Bijli ka kaam (Electrician)',
      rate_amount: 1100,
      rate_unit: 'per_day',
      duration: '2 din',
      perks: ['Chai-nashta'],
      settlement_day: 'Roz shaam (rozana)',
    },
    tags: ['haggle', 'words-number', 'no-names', 'distractor-number', 'lowercase'],
  },
  {
    id: 'h06',
    language: 'hinglish',
    transcript:
      'namaste madam main geeta jhadu pocha bartan ka kaam karti hoon. haan geeta mera naam neha hai. roz subah do ghante ka kaam hai. ' +
      'mahine ka kitna logi. teen hazaar. dhai hazaar kar lo. nahi didi teen hazaar se kam nahi. theek hai teen hazaar mahine ka pakka. ' +
      'khana nahi milega bas chai milegi. paisa mahine ke aakhir mein dungi. kaam regular rahega',
    expected: {
      worker_name: 'Geeta',
      employer_name: 'Neha',
      trade: 'Safai (Cleaning)',
      rate_amount: 3000,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['Chai-nashta'],
      settlement_day: 'Mahine ke aakhir mein',
    },
    tags: ['haggle', 'negated-perk', 'words-number', 'lowercase'],
  },
  {
    id: 'h07',
    language: 'hinglish',
    transcript:
      'sahab main driver hoon naam rajesh. mera naam kapoor hai mujhe gaadi chalane ke liye driver chahiye. mahine ka kitna. bees hazaar. ' +
      'atthara hazaar dunga. unnees hazaar kar do sahab. theek hai unnees hazaar mahine ka final. ' +
      'rehne ki jagah milegi aur diwali bonus bhi. salary har mahine 1 tarikh ko. pakki naukri hai',
    expected: {
      worker_name: 'Rajesh',
      employer_name: 'Kapoor',
      trade: 'Gaadi chalana (Driver)',
      rate_amount: 19000,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['Rehne ki jagah', 'Bonus / Inaam'],
      settlement_day: 'Har mahine ki 1 tareekh',
    },
    tags: ['haggle', 'words-number', 'lowercase'],
  },
  {
    id: 'h08',
    language: 'hinglish',
    transcript:
      'mistri ji deewar ki chinai aur plaster karna hai. kitne din lagenge. das din. roz ka kitna. raj mistri ka roz ka 900 rupaye. ' +
      '850 chalega. theek hai 850 roz ka pakka. aane jaane ka kiraya alag dena. haan kiraya de denge. hisaab har shanivar ko',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Chinai (Mason)',
      rate_amount: 850,
      rate_unit: 'per_day',
      duration: '10 din',
      perks: ['Aane-jaane ka kiraya'],
      settlement_day: 'Har Shanivar',
    },
    tags: ['haggle', 'digits', 'no-names', 'lowercase'],
  },
  {
    id: 'h09',
    language: 'hinglish',
    transcript:
      'main darji hoon naam anwar. hamari dukaan pe silai ka kaam hai blouse aur kurte. mahine ka kitna loge. barah hazaar. das hazaar. ' +
      'gyarah hazaar pakka kar do. chalo gyarah hazaar mahine ka final. teen mahine ka kaam hai shaadi ka season. paisa mahine ke end mein milega',
    expected: {
      worker_name: 'Anwar',
      employer_name: null,
      trade: 'Silai (Tailor)',
      rate_amount: 11000,
      rate_unit: 'per_month',
      duration: '3 mahine',
      perks: [],
      settlement_day: 'Mahine ke aakhir mein',
    },
    tags: ['haggle', 'words-number', 'lowercase'],
  },
  {
    id: 'h10',
    language: 'hinglish',
    transcript:
      'mali bhaiya ghar ke bagiche ki dekhbhal karni hai hafte mein do din aana hoga. mahine ka kitna loge. teen hazaar. ' +
      'dhai hazaar de denge. theek hai sahab dhai hazaar mahine ka pakka. paisa har mahine 10 tarikh ko milega',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Bagvani (Mali)',
      rate_amount: 2500,
      rate_unit: 'per_month',
      duration: null,
      perks: [],
      settlement_day: 'Har mahine ki 10 tareekh',
    },
    tags: ['haggle', 'words-number', 'no-names', 'distractor-number', 'lowercase'],
  },
  {
    id: 'h11',
    language: 'hinglish',
    transcript:
      'society mein raat ka chowkidar chahiye. main guard ka kaam karta hoon mera naam bahadur hai. tankhwah kitni. pandrah hazaar mahina. ' +
      'chaudah hazaar milega. theek hai chaudah hazaar chalega. pakka. mahine mein chaar chhutti milegi. salary 7 tarikh ko aayegi',
    expected: {
      worker_name: 'Bahadur',
      employer_name: null,
      trade: 'Chaukidari (Guard)',
      rate_amount: 14000,
      rate_unit: 'per_month',
      duration: null,
      perks: ['4 chhutti / mahina'],
      settlement_day: 'Har mahine ki 7 tareekh',
    },
    tags: ['haggle', 'words-number', 'lowercase'],
  },
  {
    id: 'h12',
    language: 'hinglish',
    transcript:
      'teen din ka loading ka kaam hai godown mein. majdoori kitni. roz ka 600. 500 mein karo. 550 final karo seth. ' +
      'theek hai 550 roz pakka. dopahar ka khana yahin milega. roz ka hisaab roz',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Mazdoori (Labour)',
      rate_amount: 550,
      rate_unit: 'per_day',
      duration: '3 din',
      perks: ['Khana milega'],
      settlement_day: 'Roz shaam (rozana)',
    },
    tags: ['haggle', 'digits', 'no-names', 'lowercase'],
  },
  {
    id: 'h13',
    language: 'hinglish',
    transcript:
      'pure ghar ki putai ka theka dena hai. main painter hoon naam pappu. pura kaam pachchees hazaar mein karunga. bees hazaar. ' +
      'baais hazaar final sahab. theek hai baais hazaar pakka. paanch hazaar advance abhi de raha hoon. baki kaam khatam hone par. ' +
      'ek hafte mein khatam karna',
    expected: {
      worker_name: 'Pappu',
      employer_name: null,
      trade: 'Painting (Putai)',
      rate_amount: 22000,
      rate_unit: 'fixed_job',
      duration: '1 hafta',
      perks: ['Advance ₹5,000'],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'advance', 'words-number', 'lowercase'],
  },
  {
    id: 'h14',
    language: 'hinglish',
    transcript:
      'bhaiya ghar mein shaadi hai do din khana banana hai sau logon ka. main halwai hoon. per day kitna loge. per day dedh hazaar. ' +
      'thoda kam karo. chalo barah sau roz ka pakka',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Khana Banana (Cook)',
      rate_amount: 1200,
      rate_unit: 'per_day',
      duration: '2 din',
      perks: [],
      settlement_day: null,
    },
    tags: ['haggle', 'words-number', 'no-names', 'distractor-number', 'lowercase'],
  },
  {
    id: 'h15',
    language: 'hinglish',
    transcript:
      'purane furniture ki marammat aur polish karni hai. main carpenter hoon. roz ka 1000 lunga. 900 de dunga. ' +
      'theek hai 900 roz chalega. chaar din ka kaam hai. hisaab har hafte',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Carpentry (Badhai)',
      rate_amount: 900,
      rate_unit: 'per_day',
      duration: '4 din',
      perks: [],
      settlement_day: 'Har hafte',
    },
    tags: ['haggle', 'digits', 'no-names', 'lowercase'],
  },
  {
    id: 'h16',
    language: 'hinglish',
    transcript:
      'teen din ke liye outstation jaana hai draivar chahiye. roz ka kitna. roz ka 1200 aur khana. 1000 karo. 1100 final. ' +
      'theek hai 1100 roz. khana hum denge. rehne ki jagah bhi. hisaab wapas aake',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Gaadi chalana (Driver)',
      rate_amount: 1100,
      rate_unit: 'per_day',
      duration: '3 din',
      perks: ['Khana milega', 'Rehne ki jagah'],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'digits', 'no-names', 'lowercase'],
  },
  {
    id: 'h17',
    language: 'hinglish',
    transcript:
      'main electrician hoon naam deepak. naye flat mein puri wiring karni hai. pure kaam ka kitna. pure kaam ka 25000. 20000. ' +
      '22000 fix kar do. theek hai 22000 pakka. aane jaane ka kiraya nahi milega. das din mein khatam karna. paisa kaam khatam hone par',
    expected: {
      worker_name: 'Deepak',
      employer_name: null,
      trade: 'Bijli ka kaam (Electrician)',
      rate_amount: 22000,
      rate_unit: 'fixed_job',
      duration: '10 din',
      perks: [],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'negated-perk', 'digits', 'lowercase'],
  },
  {
    id: 'h18',
    language: 'hinglish',
    transcript:
      'main rekha hoon bartan aur kapde ka kaam karti hoon. main sharma aunty. mahine ka 4000. 3500 kar lo. theek hai 3500 pakka. ' +
      'advance 1000 chahiye. haan advance 1000 de dungi. paisa har mahine 5 tarikh ko. itwar ko chhutti',
    expected: {
      worker_name: 'Rekha',
      employer_name: 'Sharma',
      trade: 'Safai (Cleaning)',
      rate_amount: 3500,
      rate_unit: 'per_month',
      duration: null,
      perks: ['Advance ₹1,000', 'Ravivar chhutti'],
      settlement_day: 'Har mahine ki 5 tareekh',
    },
    tags: ['haggle', 'advance', 'digits', 'lowercase'],
  },
  {
    id: 'h19',
    language: 'hinglish',
    transcript:
      'gate ki welding karni hai. main welder hoon. pura kaam 6000. 5000. 5500 final. theek hai 5500 pakka. kal ek din ka kaam',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: null,
      rate_amount: 5500,
      rate_unit: 'fixed_job',
      duration: '1 din',
      perks: [],
      settlement_day: null,
    },
    tags: ['haggle', 'digits', 'unknown-trade', 'no-names', 'lowercase'],
  },
  {
    id: 'h20',
    language: 'hinglish',
    transcript:
      'teen AC ki servicing karni hai. ek AC ka 500 lagega teen ka 1500. 1200 mein karo. chalo 1300 final. theek hai 1300 pakka total. ' +
      'paisa kaam ke baad',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: null,
      rate_amount: 1300,
      rate_unit: 'fixed_job',
      duration: null,
      perks: [],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'digits', 'unknown-trade', 'no-names'],
  },
  {
    id: 'h21',
    language: 'hinglish',
    transcript:
      'dadi ki dekhbhal ke liye caretaker chahiye din raat. main sunita hoon pehle bhi yeh kaam kiya hai. mahine ka 15000. 12000. ' +
      '13000 final kar do. theek hai 13000 mahine ka pakka. rehne ki jagah aur khana milega. salary har mahine 1 tarikh. kaam permanent hai',
    expected: {
      worker_name: 'Sunita',
      employer_name: null,
      trade: 'Dekhbhal (Caretaker)',
      rate_amount: 13000,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['Rehne ki jagah', 'Khana milega'],
      settlement_day: 'Har mahine ki 1 tareekh',
    },
    tags: ['haggle', 'digits', 'lowercase'],
  },
  {
    id: 'h22',
    language: 'hinglish',
    transcript:
      'pentar bhaiya office ki putai do hafte ka kaam hai. roz ka kitna. aath sau. saadhe saat sau chalega. ' +
      'theek hai saadhe saat sau roz pakka. overtime alag se denge. hisaab har hafte',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Painting (Putai)',
      rate_amount: 750,
      rate_unit: 'per_day',
      duration: '2 hafte',
      perks: ['Overtime alag se'],
      settlement_day: 'Har hafte',
    },
    tags: ['haggle', 'words-number', 'no-names', 'lowercase'],
  },
  {
    id: 'h23',
    language: 'hinglish',
    transcript:
      'main raj mistri hoon das saal ka experience hai naam mohan. bathroom mein tiles lagani hai. pure kaam ka kitna. pure kaam ka 8000. ' +
      '7000. 7500 final. theek hai 7500 pakka. teen din mein ho jayega. cement aur tiles aapki. paisa kaam khatam hone par',
    expected: {
      worker_name: 'Mohan',
      employer_name: null,
      trade: 'Chinai (Mason)',
      rate_amount: 7500,
      rate_unit: 'fixed_job',
      duration: '3 din',
      perks: ['Saamaan employer dega'],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'digits', 'distractor-number', 'lowercase'],
  },
  {
    id: 'h24',
    language: 'hinglish',
    transcript:
      'jhadu pocha ka kaam hai roz. din ka kitna. din ka 300 rupaye. 250 chalega. 280 kar lo didi. theek hai 280 roz ka pakka. ' +
      'paisa har somvar ko milega',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Safai (Cleaning)',
      rate_amount: 280,
      rate_unit: 'per_day',
      duration: null,
      perks: [],
      settlement_day: 'Har Somvar',
    },
    tags: ['haggle', 'digits', 'no-names', 'lowercase'],
  },
  {
    id: 'h25',
    language: 'hinglish',
    transcript:
      'malba uthane ke liye do helper chahiye. ek din ka kaam hai. kitna loge. har aadmi roz ka 700. 600 de dunga. haan 600 sahi hai',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Mazdoori (Labour)',
      rate_amount: 600,
      rate_unit: 'per_day',
      duration: '1 din',
      perks: [],
      settlement_day: null,
    },
    tags: ['haggle', 'digits', 'no-names', 'distractor-number', 'lowercase'],
  },
  {
    id: 'h26',
    language: 'hinglish',
    transcript:
      'Ramu bhaiya, Gupta ji bol raha hoon. dukaan ka shutter paint karna hai. haan Gupta ji ho jayega. kitna loge. ' +
      'pura kaam 3000 rupaye. 2500 final. theek hai 2500 pakka. paint hamara. paisa kaam khatam hone par',
    expected: {
      worker_name: 'Ramu',
      employer_name: 'Gupta',
      trade: 'Painting (Putai)',
      rate_amount: 2500,
      rate_unit: 'fixed_job',
      duration: null,
      perks: ['Saamaan employer dega'],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'digits', 'address-names'],
  },

  /* ------------------------------ Hindi (Devanagari) ------------------------------ */
  {
    id: 'd01',
    language: 'hindi',
    transcript:
      'नमस्ते, मेरा नाम अनिल है, मुझे घर की पुताई करवानी है। जी, मैं पेंटर हूँ, मेरा नाम राजू है। कितने दिन लगेंगे? पाँच दिन लगेंगे। ' +
      'रोज़ का कितना लोगे? रोज़ का एक हज़ार। आठ सौ चलेगा? नहीं साहब, नौ सौ रोज़ का पक्का कर दीजिए। ठीक है, नौ सौ रुपये रोज़ पक्का। ' +
      'चाय मिलेगी। हिसाब शुक्रवार को।',
    expected: {
      worker_name: 'राजू',
      employer_name: 'अनिल',
      trade: 'पुताई (पेंटिंग)',
      rate_amount: 900,
      rate_unit: 'per_day',
      duration: '5 दिन',
      perks: ['चाय-नाश्ता'],
      settlement_day: 'शुक्रवार',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'd02',
    language: 'hindi',
    transcript:
      'बाथरूम में नई पाइप लाइन डालनी है और टंकी का कनेक्शन। पूरे काम का कितना लगेगा? पूरे काम का चार हज़ार। तीन हज़ार में करो। ' +
      'साढ़े तीन हज़ार फाइनल। ठीक है, साढ़े तीन हज़ार पक्का। सामान आपका रहेगा। दो दिन का काम है। पैसा काम पूरा होने पर दूँगा।',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'प्लंबिंग (नल का काम)',
      rate_amount: 3500,
      rate_unit: 'fixed_job',
      duration: '2 दिन',
      perks: ['सामान मालिक देगा'],
      settlement_day: 'काम पूरा होने पर',
    },
    tags: ['haggle', 'words-number', 'no-names'],
  },
  {
    id: 'd03',
    language: 'hindi',
    transcript:
      'नमस्ते दीदी, मैं कमला हूँ, खाना बनाने का काम करती हूँ। मैं मिसेज़ गुप्ता। महीने का कितना लोगी? आठ हज़ार। सात हज़ार दूँगी। ' +
      'साढ़े सात हज़ार कर लीजिए। ठीक है, साढ़े सात हज़ार महीने का पक्का। एडवांस दो हज़ार चाहिए। ठीक है, एडवांस दो हज़ार दे दूँगी। ' +
      'तनख्वाह हर महीने की 1 तारीख को। काम रेगुलर रहेगा।',
    expected: {
      worker_name: 'कमला',
      employer_name: 'मिसेज़ गुप्ता',
      trade: 'खाना बनाना (रसोइया)',
      rate_amount: 7500,
      rate_unit: 'per_month',
      duration: 'लगातार (महीने-दर-महीने)',
      perks: ['एडवांस ₹2,000'],
      settlement_day: 'हर महीने की 1 तारीख',
    },
    tags: ['haggle', 'advance', 'words-number'],
  },
  {
    id: 'd04',
    language: 'hindi',
    transcript:
      'मुझे दरवाज़े और खिड़कियों का काम करवाना है। मैं बढ़ई हूँ, नाम असलम। पूरे काम का बीस हज़ार लगेगा। सोलह हज़ार में करो। ' +
      'अठारह हज़ार फाइनल। ठीक है, अठारह हज़ार पक्का। लकड़ी आपकी रहेगी। एक हफ़्ते में काम खत्म कर दूँगा। पैसा काम पूरा होने पर।',
    expected: {
      worker_name: 'असलम',
      employer_name: null,
      trade: 'बढ़ईगिरी (कारपेंटरी)',
      rate_amount: 18000,
      rate_unit: 'fixed_job',
      duration: '1 हफ़्ता',
      perks: ['सामान मालिक देगा'],
      settlement_day: 'काम पूरा होने पर',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'd05',
    language: 'hindi',
    transcript:
      'बिजली का काम है, पूरे घर की वायरिंग बदलनी है। रोज़ का कितना लोगे? रोज़ का बारह सौ। एक हज़ार चलेगा? ठीक है, एक हज़ार रोज़ पक्का। ' +
      'तीन दिन लगेंगे। हिसाब रोज़ शाम को कर देना।',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'बिजली का काम',
      rate_amount: 1000,
      rate_unit: 'per_day',
      duration: '3 दिन',
      perks: [],
      settlement_day: 'रोज़ शाम',
    },
    tags: ['haggle', 'words-number', 'no-names'],
  },
  {
    id: 'd06',
    language: 'hindi',
    transcript:
      'मैं सीमा हूँ, झाड़ू पोछा का काम करती हूँ। मेरा नाम प्रिया है। महीने का कितना? ढाई हज़ार। दो हज़ार दूँगी। ठीक है, सवा दो हज़ार पक्का। ' +
      'खाना नहीं मिलेगा। रविवार को छुट्टी। पैसा महीने के आख़िर में।',
    expected: {
      worker_name: 'सीमा',
      employer_name: 'प्रिया',
      trade: 'सफ़ाई',
      rate_amount: 2250,
      rate_unit: 'per_month',
      duration: null,
      perks: ['रविवार छुट्टी'],
      settlement_day: 'महीने के आख़िर में',
    },
    tags: ['haggle', 'negated-perk', 'words-number'],
  },
  {
    id: 'd07',
    language: 'hindi',
    transcript:
      'मुझे ड्राइवर चाहिए, रोज़ ऑफिस छोड़ना और लाना। मैं ड्राइवर हूँ, मेरा नाम सुनील है। महीने का कितना? अठारह हज़ार। पंद्रह हज़ार। ' +
      'सोलह हज़ार पक्का कर दीजिए। ठीक है, सोलह हज़ार महीने का पक्का। ओवरटाइम अलग से मिलेगा। तनख्वाह हर महीने की 7 तारीख को।',
    expected: {
      worker_name: 'सुनील',
      employer_name: null,
      trade: 'गाड़ी चलाना (ड्राइवर)',
      rate_amount: 16000,
      rate_unit: 'per_month',
      duration: null,
      perks: ['ओवरटाइम अलग से'],
      settlement_day: 'हर महीने की 7 तारीख',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'd08',
    language: 'hindi',
    transcript:
      'राजमिस्त्री चाहिए, छत की ढलाई और दीवार की चिनाई। दो हफ़्ते का काम है। रोज़ का कितना? रोज़ का एक हज़ार। नौ सौ दूँगा। ' +
      'ठीक है नौ सौ रोज़ पक्का। आने जाने का किराया देना होगा। हाँ किराया मिलेगा। हिसाब हर शनिवार को।',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'चिनाई (राजमिस्त्री)',
      rate_amount: 900,
      rate_unit: 'per_day',
      duration: '2 हफ़्ते',
      perks: ['आने-जाने का किराया'],
      settlement_day: 'हर शनिवार',
    },
    tags: ['haggle', 'words-number', 'no-names'],
  },
  {
    id: 'd09',
    language: 'hindi',
    transcript:
      'बेटी की शादी के बीस सूट सिलने हैं। मैं दर्ज़ी हूँ, नाम सलमा। पूरे काम का कितना? पूरे काम का दस हज़ार। आठ हज़ार। नौ हज़ार फाइनल। ' +
      'ठीक है नौ हज़ार पक्का। कपड़ा हमारा है। पंद्रह दिन में दे दूँगी। पैसा काम पूरा होने पर।',
    expected: {
      worker_name: 'सलमा',
      employer_name: null,
      trade: 'सिलाई (दर्ज़ी)',
      rate_amount: 9000,
      rate_unit: 'fixed_job',
      duration: '15 दिन',
      perks: ['सामान मालिक देगा'],
      settlement_day: 'काम पूरा होने पर',
    },
    tags: ['haggle', 'words-number', 'distractor-number'],
  },
  {
    id: 'd10',
    language: 'hindi',
    transcript:
      'माली चाहिए, बगीचे में पौधे लगाने और पानी देने का काम। महीने का तीन हज़ार। ढाई हज़ार। ठीक है, ढाई हज़ार महीने का पक्का। ' +
      'पैसा हर महीने की 10 तारीख को।',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'बाग़वानी (माली)',
      rate_amount: 2500,
      rate_unit: 'per_month',
      duration: null,
      perks: [],
      settlement_day: 'हर महीने की 10 तारीख',
    },
    tags: ['haggle', 'words-number', 'no-names'],
  },
  {
    id: 'd11',
    language: 'hindi',
    transcript:
      'मैं चौकीदार हूँ, नाम रामसिंह। गोदाम की रात की चौकीदारी करनी है। महीने का कितना? बारह हज़ार। ग्यारह हज़ार। ठीक है ग्यारह हज़ार पक्का। ' +
      'महीने में दो छुट्टी मिलेगी। रहने की जगह भी मिलेगी। तनख्वाह महीने के आख़िर में।',
    expected: {
      worker_name: 'रामसिंह',
      employer_name: null,
      trade: 'चौकीदारी',
      rate_amount: 11000,
      rate_unit: 'per_month',
      duration: null,
      perks: ['2 छुट्टी / महीना', 'रहने की जगह'],
      settlement_day: 'महीने के आख़िर में',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'd12',
    language: 'hindi',
    transcript:
      'चार दिन ईंट उठाने का काम है, दो मज़दूर चाहिए। रोज़ का कितना? रोज़ का सात सौ। छह सौ दूँगा। साढ़े छह सौ पक्का। ठीक है साढ़े छह सौ रोज़। ' +
      'दोपहर का खाना मिलेगा। हिसाब रोज़ शाम को।',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'मज़दूरी',
      rate_amount: 650,
      rate_unit: 'per_day',
      duration: '4 दिन',
      perks: ['खाना मिलेगा'],
      settlement_day: 'रोज़ शाम',
    },
    tags: ['haggle', 'words-number', 'no-names', 'distractor-number'],
  },
  {
    id: 'd13',
    language: 'hindi',
    transcript:
      'पूरे फ्लैट की पुताई का ठेका देना है। मैं पेंटर हूँ, नाम मुकेश। पूरा काम तीस हज़ार। पच्चीस हज़ार। सत्ताईस हज़ार फाइनल। ' +
      'ठीक है सत्ताईस हज़ार पक्का। पाँच हज़ार एडवांस अभी दे देता हूँ। पेंट हमारा रहेगा। दस दिन में काम खत्म करना।',
    expected: {
      worker_name: 'मुकेश',
      employer_name: null,
      trade: 'पुताई (पेंटिंग)',
      rate_amount: 27000,
      rate_unit: 'fixed_job',
      duration: '10 दिन',
      perks: ['एडवांस ₹5,000', 'सामान मालिक देगा'],
      settlement_day: null,
    },
    tags: ['haggle', 'advance', 'words-number'],
  },
  {
    id: 'd14',
    language: 'hindi',
    transcript:
      'घर में पूजा है, दो दिन सौ लोगों का खाना बनाना है। रसोइया हूँ मैं। रोज़ का कितना? रोज़ का दो हज़ार। डेढ़ हज़ार। ' +
      'ठीक है, अठारह सौ रोज़ का पक्का। पैसा काम पूरा होने पर।',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'खाना बनाना (रसोइया)',
      rate_amount: 1800,
      rate_unit: 'per_day',
      duration: '2 दिन',
      perks: [],
      settlement_day: 'काम पूरा होने पर',
    },
    tags: ['haggle', 'words-number', 'no-names', 'distractor-number'],
  },
  {
    id: 'd15',
    language: 'hindi',
    transcript:
      'बच्चे की देखभाल के लिए आया चाहिए। मैं मीना हूँ। महीने का कितना? दस हज़ार। नौ हज़ार। ठीक है नौ हज़ार पक्का। ' +
      'सुबह का नाश्ता और खाना मिलेगा। तनख्वाह हर महीने की 5 तारीख को।',
    expected: {
      worker_name: 'मीना',
      employer_name: null,
      trade: 'देखभाल',
      rate_amount: 9000,
      rate_unit: 'per_month',
      duration: null,
      perks: ['चाय-नाश्ता', 'खाना मिलेगा'],
      settlement_day: 'हर महीने की 5 तारीख',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'd16',
    language: 'hindi',
    transcript:
      'कपड़े प्रेस करने के लिए धोबी चाहिए। महीने का कितना? पंद्रह सौ। बारह सौ। ठीक है तेरह सौ पक्का। पैसा महीने के आख़िर में।',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: null,
      rate_amount: 1300,
      rate_unit: 'per_month',
      duration: null,
      perks: [],
      settlement_day: 'महीने के आख़िर में',
    },
    tags: ['haggle', 'words-number', 'unknown-trade', 'no-names'],
  },
  {
    id: 'd17',
    language: 'hindi',
    transcript:
      'टंकी की सफ़ाई और नल ठीक करना है। प्लंबर हूँ, नाम विनोद। एक दिन का काम है। कितना लोगे? एक दिन का आठ सौ। सात सौ। ' +
      'ठीक है सात सौ पक्का। चाय नहीं मिलेगी, खुद ले आना।',
    expected: {
      worker_name: 'विनोद',
      employer_name: null,
      trade: 'प्लंबिंग (नल का काम)',
      rate_amount: 700,
      rate_unit: 'per_day',
      duration: '1 दिन',
      perks: [],
      settlement_day: null,
    },
    tags: ['haggle', 'negated-perk', 'words-number'],
  },
  {
    id: 'd18',
    language: 'hindi',
    transcript:
      'दुकान में नई लाइट और पंखे लगाने हैं। मैं इलेक्ट्रीशियन हूँ। पूरे काम का कितना? छह हज़ार। पाँच हज़ार। साढ़े पाँच हज़ार पक्का। ' +
      'ठीक है। तार और सामान हमारा। सोमवार को पैसा दे दूँगा।',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'बिजली का काम',
      rate_amount: 5500,
      rate_unit: 'fixed_job',
      duration: null,
      perks: ['सामान मालिक देगा'],
      settlement_day: 'सोमवार',
    },
    tags: ['haggle', 'words-number', 'no-names'],
  },
  {
    id: 'd19',
    language: 'hindi',
    transcript:
      'वर्मा जी, मैं बर्तन और सफ़ाई का काम कर दूँगी। ठीक है सुनीता दीदी, महीने का कितना लोगी? चार हज़ार। साढ़े तीन हज़ार। ' +
      'ठीक है साढ़े तीन हज़ार महीने का पक्का। हर रविवार छुट्टी। पैसा हर महीने की 1 तारीख को।',
    expected: {
      worker_name: 'सुनीता',
      employer_name: 'वर्मा',
      trade: 'सफ़ाई',
      rate_amount: 3500,
      rate_unit: 'per_month',
      duration: null,
      perks: ['रविवार छुट्टी'],
      settlement_day: 'हर महीने की 1 तारीख',
    },
    tags: ['haggle', 'words-number', 'address-names'],
  },
  {
    id: 'd20',
    language: 'hindi',
    transcript:
      'मकान बनाने का काम है, डेढ़ महीने चलेगा। मैं मिस्त्री हूँ, बीस साल का अनुभव है। रोज़ का कितना? रोज़ का ग्यारह सौ। एक हज़ार। ' +
      'ठीक है एक हज़ार रोज़ पक्का। रहने की जगह मिलेगी। हिसाब हर हफ़्ते।',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'चिनाई (राजमिस्त्री)',
      rate_amount: 1000,
      rate_unit: 'per_day',
      duration: '1.5 महीने',
      perks: ['रहने की जगह'],
      settlement_day: 'हर हफ़्ते',
    },
    tags: ['haggle', 'words-number', 'no-names', 'distractor-number'],
  },

  /* ------------------------------ Indian English ------------------------------ */
  {
    id: 'e01',
    language: 'english',
    transcript:
      'Hi, I am Priya. I need my living room and two bedrooms painted. Hello madam, my name is Arjun, I am a painter. ' +
      'How long will it take? Five days. What is your rate? 1000 rupees a day. That is too much, 750? No madam, 850 per day final. ' +
      'Okay, 850 per day confirmed. Paint will be ours. Payment every Saturday.',
    expected: {
      worker_name: 'Arjun',
      employer_name: 'Priya',
      trade: 'Painting',
      rate_amount: 850,
      rate_unit: 'per_day',
      duration: '5 days',
      perks: ['Materials by employer'],
      settlement_day: 'Every Saturday',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'e02',
    language: 'english',
    transcript:
      'The kitchen sink pipe is leaking and the bathroom tap needs replacing. I am a plumber. For the whole job, 1500 rupees. ' +
      'Can you do 1200? Let us say 1300, final. Okay, 1300 for the whole job, done. I will pay on completion. It is a one day job.',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Plumbing',
      rate_amount: 1300,
      rate_unit: 'fixed_job',
      duration: '1 day',
      perks: [],
      settlement_day: 'On job completion',
    },
    tags: ['haggle', 'digits', 'no-names'],
  },
  {
    id: 'e03',
    language: 'english',
    transcript:
      'Good morning, I am Lakshmi, I cook. I am Mrs. Iyer. We need breakfast and dinner cooked. What is your monthly salary? ' +
      '9000 a month. Can you do 8000? 8500, madam, final. Okay, 8500 per month confirmed. You will get Sunday off. ' +
      'Salary on the 5th of every month. This is a permanent job.',
    expected: {
      worker_name: 'Lakshmi',
      employer_name: 'Mrs. Iyer',
      trade: 'Cooking',
      rate_amount: 8500,
      rate_unit: 'per_month',
      duration: 'Ongoing (month-to-month)',
      perks: ['Sunday off'],
      settlement_day: '5th of every month',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'e04',
    language: 'english',
    transcript:
      'I need a wardrobe and a TV unit made. I am a carpenter, my name is Joseph. For the whole job, 25000. Plywood will be yours. ' +
      '20000? 22000 fixed. Okay, 22000 confirmed. I will give you an advance of 5000 now. It will take two weeks. Payment on completion.',
    expected: {
      worker_name: 'Joseph',
      employer_name: null,
      trade: 'Carpentry',
      rate_amount: 22000,
      rate_unit: 'fixed_job',
      duration: '2 weeks',
      perks: ['Materials by employer', 'Advance ₹5,000'],
      settlement_day: 'On job completion',
    },
    tags: ['haggle', 'advance', 'digits'],
  },
  {
    id: 'e05',
    language: 'english',
    transcript:
      'I need an electrician to fix the wiring in the office. 1200 per day. Will 1000 work? Make it 1100. Okay, 1100 per day, deal. ' +
      'It will take three days. Tea will be provided. Payment every evening.',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Electrical work',
      rate_amount: 1100,
      rate_unit: 'per_day',
      duration: '3 days',
      perks: ['Tea & breakfast'],
      settlement_day: 'Every evening (daily)',
    },
    tags: ['haggle', 'digits', 'no-names'],
  },
  {
    id: 'e06',
    language: 'english',
    transcript:
      'My name is Kavita, I do cleaning and washing dishes. I am Mr. Rao. How much per month? 5000. I can pay 4000. 4500 final sir. ' +
      'Okay, 4500 per month. No meals, but tea in the morning. Two days off a month. Salary at the end of the month.',
    expected: {
      worker_name: 'Kavita',
      employer_name: 'Mr. Rao',
      trade: 'Cleaning',
      rate_amount: 4500,
      rate_unit: 'per_month',
      duration: null,
      perks: ['Tea & breakfast', '2 days off / month'],
      settlement_day: 'End of the month',
    },
    tags: ['haggle', 'negated-perk', 'digits'],
  },
  {
    id: 'e07',
    language: 'english',
    transcript:
      'I need a driver for my car. I am a driver, my name is Ravi, ten years experience. How much per month? 22000. I can do 20000. ' +
      '21000 sir. Okay, 21000 a month confirmed. Overtime paid extra. Salary on the 1st of every month. It is a long term job.',
    expected: {
      worker_name: 'Ravi',
      employer_name: null,
      trade: 'Driving',
      rate_amount: 21000,
      rate_unit: 'per_month',
      duration: 'Ongoing (month-to-month)',
      perks: ['Overtime paid extra'],
      settlement_day: '1st of every month',
    },
    tags: ['haggle', 'digits', 'distractor-number'],
  },
  {
    id: 'e08',
    language: 'english',
    transcript:
      'We need a mason to build a compound wall. It is about ten days of work. My rate is 1000 rupees a day. Can you do 900? ' +
      'Okay, 900 per day final. Cement and bricks are ours. Travel allowance will be paid. Payment every week.',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Masonry',
      rate_amount: 900,
      rate_unit: 'per_day',
      duration: '10 days',
      perks: ['Materials by employer', 'Travel allowance'],
      settlement_day: 'Every week',
    },
    tags: ['haggle', 'digits', 'no-names'],
  },
  {
    id: 'e09',
    language: 'english',
    transcript:
      'I am a tailor, my name is Farida. I need ten school uniforms stitched. For the whole job 3000 rupees. 2500? Okay, 2700 final. ' +
      'Done, 2700 for the job. Cloth is ours. Ready in one week. I will pay when the job is done.',
    expected: {
      worker_name: 'Farida',
      employer_name: null,
      trade: 'Tailoring',
      rate_amount: 2700,
      rate_unit: 'fixed_job',
      duration: '1 week',
      perks: ['Materials by employer'],
      settlement_day: 'On job completion',
    },
    tags: ['haggle', 'digits', 'distractor-number'],
  },
  {
    id: 'e10',
    language: 'english',
    transcript:
      'We need a gardener twice a week for the lawn. How much a month? 4000. Can you do 3000? 3500, final. Okay, 3500 per month. ' +
      'Payment on the 10th of every month.',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Gardening',
      rate_amount: 3500,
      rate_unit: 'per_month',
      duration: null,
      perks: [],
      settlement_day: '10th of every month',
    },
    tags: ['haggle', 'digits', 'no-names'],
  },
  {
    id: 'e11',
    language: 'english',
    transcript:
      'I am looking for a night security guard for the shop. My name is Gurpreet, I have worked as a guard before. 15000 a month. ' +
      'I can pay 13000. 14000 sir, final. Okay, 14000 per month, deal. Accommodation will be provided. Four days off a month. ' +
      'Salary at the end of the month.',
    expected: {
      worker_name: 'Gurpreet',
      employer_name: null,
      trade: 'Security guard',
      rate_amount: 14000,
      rate_unit: 'per_month',
      duration: null,
      perks: ['Accommodation', '4 days off / month'],
      settlement_day: 'End of the month',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'e12',
    language: 'english',
    transcript:
      'I need two helpers for loading and unloading for two days. 700 a day each. I will give 600. Okay 650 a day, done. ' +
      'Lunch will be given. Payment same day.',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'General labour',
      rate_amount: 650,
      rate_unit: 'per_day',
      duration: '2 days',
      perks: ['Meals included'],
      settlement_day: 'Every evening (daily)',
    },
    tags: ['haggle', 'digits', 'no-names', 'distractor-number'],
  },
  {
    id: 'e13',
    language: 'english',
    transcript:
      'My AC is not cooling, I need it repaired and gas refilled. I am an AC mechanic. For the full job 3500. Too much, 2500. ' +
      '3000 final. Okay 3000, done. I will pay after the job.',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: null,
      rate_amount: 3000,
      rate_unit: 'fixed_job',
      duration: null,
      perks: [],
      settlement_day: 'On job completion',
    },
    tags: ['haggle', 'digits', 'unknown-trade', 'no-names'],
  },
  {
    id: 'e14',
    language: 'english',
    transcript:
      'We need a caretaker for my father, day and night. I am Mary, I have done nursing care. 18000 a month. 15000? 16000 final. ' +
      'Okay, 16000 per month confirmed. Food and a room will be provided. Salary on the 1st of every month.',
    expected: {
      worker_name: 'Mary',
      employer_name: null,
      trade: 'Caregiving',
      rate_amount: 16000,
      rate_unit: 'per_month',
      duration: null,
      perks: ['Meals included', 'Accommodation'],
      settlement_day: '1st of every month',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'e15',
    language: 'english',
    transcript:
      'Hello, I am Sanjay, I paint houses. I am Mr. Khan, I need the outside walls painted. How many days? Six days. Rate? ' +
      'Nine hundred a day. Eight hundred? Okay eight hundred and fifty per day, final. Payment on Friday.',
    expected: {
      worker_name: 'Sanjay',
      employer_name: 'Mr. Khan',
      trade: 'Painting',
      rate_amount: 850,
      rate_unit: 'per_day',
      duration: '6 days',
      perks: [],
      settlement_day: 'Friday',
    },
    tags: ['haggle', 'words-number'],
  },
]
