import type { EvalItem, Expected } from './corpus'

// Fictional, authored without parser feedback. 18 situations × 3 related scripts ×
// 10 shared cast/price cards. Count situations, not rows, as independent clusters.
type Trio<T = string> = readonly [T, T, T] // Hindi, Hinglish, English
interface Card {
  worker: string
  boss: string
  daily: number
  monthly: number
  day: Trio
  month: Trio
}

const cards: Card[] = [
  { worker: 'Rani', boss: 'Imran', daily: 750, monthly: 12500,
    day: ['साढ़े सात सौ', 'saadhe saat sau', 'seven fifty'], month: ['साढ़े बारह हज़ार', 'saadhe baarah hazaar', 'twelve thousand five hundred'] },
  { worker: 'Kabir', boss: 'Asha', daily: 1250, monthly: 25000,
    day: ['सवा हज़ार', 'sawa hazaar', 'twelve hundred and fifty'], month: ['पच्चीस हज़ार', 'pachis hazar', 'twenty-five grand'] },
  { worker: 'Neha', boss: 'Farah', daily: 900, monthly: 18000,
    day: ['९००', '900', '₹900'], month: ['१८,०००', '18k', '18,000'] },
  { worker: 'Gopal', boss: 'Vijay', daily: 1500, monthly: 22500,
    day: ['डेढ़ हज़ार', 'dedh hazar', 'fifteen hundred'], month: ['साढ़े बाईस हज़ार', 'saadhe bais hazaar', '22.5k'] },
  { worker: 'Zoya', boss: 'Meena', daily: 850, monthly: 15750,
    day: ['आठ सौ पचास', 'aath sau pachaas', 'eight hundred fifty'], month: ['पंद्रह हज़ार सात सौ पचास', '15750', '15,750'] },
  { worker: 'Dev', boss: 'Lalit', daily: 1100, monthly: 20000,
    day: ['ग्यारह सौ', 'gyaarah sau', '1,100'], month: ['बीस हज़ार', 'bees hazaar', 'twenty thousand'] },
  { worker: 'Suman', boss: 'Nitin', daily: 1000, monthly: 16500,
    day: ['₹1000', '1k', 'a thousand'], month: ['सोलह हज़ार पाँच सौ', '16.5k', 'sixteen thousand five hundred'] },
  { worker: 'Arif', boss: 'Leela', daily: 1750, monthly: 30000,
    day: ['पौने दो हज़ार', 'paune do hazaar', '1,750'], month: ['३००००', '30,000', 'thirty grand'] },
  { worker: 'Kiran', boss: 'Bina', daily: 950, monthly: 14000,
    day: ['नौ सौ पचास', '950/-', 'nine hundred and fifty'], month: ['14,000', 'chaudah hazaar', '14k'] },
  { worker: 'Manoj', boss: 'Salim', daily: 1200, monthly: 19000,
    day: ['१२००', 'baarah sau', '1200 rupees'], month: ['उन्नीस हज़ार', '19 hazaar', 'nineteen thousand'] },
]

const hindiNames = [
  ['रानी', 'इमरान'], ['कबीर', 'आशा'], ['नेहा', 'फ़राह'], ['गोपाल', 'विजय'], ['ज़ोया', 'मीना'],
  ['देव', 'ललित'], ['सुमन', 'नितिन'], ['आरिफ़', 'लीला'], ['किरण', 'बीना'], ['मनोज', 'सलीम'],
] as const

const trades = {
  Painter: ['पुताई (पेंटिंग)', 'Painting (Putai)', 'Painting'],
  Driver: ['गाड़ी चलाना (ड्राइवर)', 'Gaadi chalana (Driver)', 'Driving'],
  Plumber: ['प्लंबिंग (नल का काम)', 'Plumbing (Nal ka kaam)', 'Plumbing'],
  Electrician: ['बिजली का काम', 'Bijli ka kaam (Electrician)', 'Electrical work'],
  Cook: ['खाना बनाना (रसोइया)', 'Khana Banana (Cook)', 'Cooking'],
  Carpenter: ['बढ़ईगिरी (कारपेंटरी)', 'Carpentry (Badhai)', 'Carpentry'],
  Mason: ['चिनाई (राजमिस्त्री)', 'Chinai (Mason)', 'Masonry'],
  Guard: ['चौकीदारी', 'Chaukidari (Guard)', 'Security guard'],
  Cleaner: ['सफ़ाई', 'Safai (Cleaning)', 'Cleaning'],
  Tailor: ['सिलाई (दर्ज़ी)', 'Silai (Tailor)', 'Tailoring'],
  Gardener: ['बाग़वानी (माली)', 'Bagvani (Mali)', 'Gardening'],
  Carer: ['देखभाल', 'Dekhbhal (Caretaker)', 'Caregiving'],
} satisfies Record<string, Trio>

type Scenario = {
  key: string
  unit: Expected['rate_unit']
  trade: keyof typeof trades | null
  turns: Trio
  names?: 'none' | 'worker' | 'boss'
  duration?: Trio
  settlement?: Trio
  perks?: Trio[]
  tags: NonNullable<EvalItem['tags']>
}

// W and B are the parties, R is the agreed gross rate; X is a rejected quote.
const scenarios: Scenario[] = [
  { key: 'walk-back', unit: 'per_day', trade: 'Painter', tags: ['haggle'], turns: [
    'B जी, रंगाई के लिए X रोज़? / नहीं W, R से ऊपर नहीं। / चलो R पक्का, ब्रश मेरे। / हाँ।',
    'B ji paint ka X daily bola tha na? / W budget tight hai, R per day. / achha done, brush mera.',
    'B, I quoted X a day to paint the flat. / W, can you do R a day instead? / Deal. I bring brushes.',
  ] },
  { key: 'arrears', unit: 'per_month', trade: 'Driver', tags: ['distractor-number'], turns: [
    'ड्राइवर मैं W हूँ। B जी, तनख्वाह R महीना तय है न? / हाँ। पुराने कर्ज़ के 500 पहली तनख्वाह से काटूँगा। / ठीक है।',
    'W here, driving ki salary R monthly confirm B? / haan, purane loan ke 500 first pay se minus. / ok.',
    'W here, your new driver. B, are we set at R a month? / Yes, less 500 the first month for your old debt. / Fine.',
  ] },
  { key: 'lump', unit: 'fixed_job', trade: null, names: 'none', tags: ['unknown-trade', 'no-names'], turns: [
    'गेट की वेल्डिंग R रोज़? / अरे नहीं, पूरे काम के R। / दोनों पल्ले? / हाँ। / मंज़ूर।',
    'gate welding R daily kya? / nahi bhai R dono side ka total. / pakka phir.',
    'R per day for welding the gate? / No, R all in, both halves. / All right, agreed.',
  ] },
  { key: 'proxy', unit: 'per_day', trade: 'Plumber', tags: ['address-names'], turns: [
    'मेरा नाम मोहन है, बस मिलवा रहा हूँ। B जी, ये W हैं। / W, पाइप ठीक करने के R रोज़ दूँ? / जी B, तय रहा।',
    'mohan bol raha hu, bas intro kara du. B ye W plumber hai. / W, R per day mere yahan? / haan B done.',
    'Mohan here, just making introductions. B, meet W, the plumber. / W, I can pay R a day. / That works, B.',
  ] },
  { key: 'lunch', unit: 'per_day', trade: 'Electrician', names: 'worker', tags: ['negated-perk'], turns: [
    'मैं W, बिजली का काम करता हूँ। खाना मिलेगा? / खाना नहीं। मज़दूरी R रोज़। / ठीक है, डिब्बा ले आऊँगा।',
    'W naam hai, electrician hu. lunch bhi? / nope khana khud ka, R daily milega. / chalega.',
    'I’m W, the electrician. Lunch included? / No meals, just R a day. / Works for me.',
  ] },
  { key: 'callback', perks: [['सामान मालिक देगा', 'Saamaan employer dega', 'Materials by employer']], unit: 'fixed_job', trade: null, tags: ['unknown-trade', 'distractor-number'], turns: [
    'हेलो W? बीस... आवाज़ नहीं आ रही। / B जी अब बोलिए। / एसी मरम्मत के कुल R दूँगा। / हाँ। पुर्ज़े आपने 600 में लिए थे न? / हाँ।',
    'W suno twenty... hello? / B ab bolo. / AC repair ka R full and final. / ok. parts aapne 600 me liye? / yup.',
    'W? Twenty— [static] / Try again, B. / I’ll pay R total for the AC repair. / Agreed. You bought the parts for 600? / Correct.',
  ] },
  { key: 'trial', unit: 'per_month', trade: 'Cook', duration: ['2 महीने', '2 mahine', '2 months'], tags: ['distractor-number'], turns: [
    'B जी, आपकी रसोई में दो महीने काम करूँ? मैं W हूँ। / हाँ W, R महीना दूँगी। चार लोगों का खाना। / मंज़ूर।',
    'B, W here, cook ki trial do mahine? / yes R monthly, 4 logo ka dinner banana hai. / theek hai.',
    'B, it’s W. Two months as your cook? / Yes, R a month. Dinner for four. / I accept.',
  ] },
  { key: 'weekend', unit: 'per_day', trade: 'Carpenter', settlement: ['शनिवार', 'Shanivar', 'Saturday'], tags: ['address-names'], turns: [
    'W, दरवाज़े के लिए बढ़ई चाहिए। R दिहाड़ी दूँगा। / B जी, हिसाब कब? / शनिवार को। / ठीक।',
    'W, carpenter chahiye door ke liye, R dihadi dunga. / B ji payment kab? / shanivaar ko. / done.',
    'W, I need a carpenter for the door. I’ll pay R daily. / When do we settle, B? / Saturday. / Deal.',
  ] },
  { key: 'wrong-site', unit: 'per_day', trade: 'Mason', names: 'boss', tags: ['haggle', 'distractor-number'], turns: [
    'मैं B, साइट 17 से। राजमिस्त्री का R रोज़ तय था। / पर संदेश में X? / वो दूसरी साइट का है। / ठीक, अपना R ही रहा।',
    'B here site 17 ka owner. mistri ko R per day fix hai. / msg me X tha? / wo dusri site. / ok R hi.',
    'This is B, owner of site 17. Masonry pays R a day. / The text said X? / Different site. / R it is, then.',
  ] },
  { key: 'split', settlement: ['काम पूरा होने पर', 'Kaam khatam hone par', 'On job completion'], unit: 'fixed_job', trade: 'Painter', tags: ['distractor-number'], turns: [
    'W, दुकान की पुताई का पूरा ठेका R में लो। / B जी, पैसे कैसे? / आधा काम होने पर 300, बाकी अंत में। / पक्का।',
    'W shop painting R total karoge? / B payment kaise? / halfway pe 300 fir rest finish pe. / done.',
    'W, can you paint my shop for R total? / How will you pay, B? / 300 halfway through, balance on completion. / Agreed.',
  ] },
  { key: 'renew', unit: 'per_month', trade: 'Driver', tags: ['haggle'], turns: [
    'B जी मैं W, आपकी गाड़ी चलाता हूँ। पहले X मिलते थे। / अब से R महीना दूँगा। / ठीक। पुरानी पर्ची में X ही है। / उसे फेंक दो।',
    'B ji W driver bol raha, old pay X tha. / ab se R monthly. / ok par slip me X hai. / purani hai ignore karo.',
    'B, W here, your driver. You used to pay X. / From now on it’s R a month. / Agreed, but the slip says X. / Discard it.',
  ] },
  { key: 'laundry', unit: 'per_month', trade: null, names: 'none', tags: ['unknown-trade', 'no-names', 'distractor-number'], turns: [
    'कपड़े धोने के हर जोड़ी के 40? / नहीं, महीने का R दूँगी, गिनती नहीं। / ठीक है।',
    'laundry ka 40 per pair? / nahi monthly R flat, no counting. / haan chalega.',
    'Laundry at 40 per pair? / Make it R a month instead, no counting. / Sure, let’s do that.',
  ] },
  { key: 'night', unit: 'per_month', trade: 'Guard', tags: ['negated-perk'],
    perks: [['रहने की जगह', 'Rehne ki jagah', 'Accommodation']], turns: [
      'B जी, मैं W। रात की चौकीदारी, खाना और कमरा दोनों? / कमरा मुफ़्त, खाना नहीं। वेतन R महीना। / हाँ, तय।',
      'B ji W here, night guard ko food plus room? / room free hai, meals nahi. R per month. / done.',
      'B, this is W. Does the night guard get board and lodging? / Free room but no meals. R monthly. / I accept.',
    ] },
  { key: 'extra', unit: 'per_day', trade: 'Cleaner', tags: ['distractor-number'],
    perks: [['ओवरटाइम अलग से', 'Overtime alag se', 'Overtime paid extra']], turns: [
      'W, सफ़ाई के R रोज़, आठ घंटे। / B जी, नौ घंटे हुए तो? / ओवरटाइम अलग से दूँगा। / ठीक।',
      'W cleaning ka daily R for 8 hrs. / B nau ghante ho gaye toh? / overtime extra dunga. / pakka.',
      'W, I’ll pay R a day for eight hours of cleaning. / What about hour nine, B? / Overtime paid separately. / Good.',
    ] },
  { key: 'batch', unit: 'fixed_job', trade: 'Tailor', names: 'worker', tags: ['distractor-number'], turns: [
    'W, छह कमीज़ों की सिलाई के R। / एक के? / नहीं, सारे छह के। / ठीक है, नाप भेज दो।',
    'W, 6 shirts ki silai ke R. / each? / na pure batch ke. / ok size bhejo.',
    'W, I can pay R to stitch six shirts. / Each? / For all six together. / Fine, send measurements.',
  ] },
  { key: 'gate', unit: 'per_day', trade: 'Gardener', tags: ['distractor-number'],
    duration: ['3 दिन', '3 din', '3 days'], perks: [['आने-जाने का किराया', 'Aane-jaane ka kiraya', 'Travel allowance']], turns: [
      'B जी, माली W बोल रहा हूँ। तीन दिन बगीचा सँवारना है? / हाँ, R रोज़ और बस का किराया दूँगा। गेट 5 से आना। / ठीक।',
      'B ji W mali here, 3 din garden ka kaam? / haan R per day plus bus fare meri taraf se. gate 5 se aana. / ok.',
      'B, W the gardener calling. Three days of gardening? / Yes, R daily plus bus fare. Use gate five. / Sure.',
    ] },
  { key: 'relative', unit: 'per_month', trade: 'Carer', tags: ['address-names'],
    perks: [['खाना मिलेगा', 'Khana milega', 'Meals included']], turns: [
      'W, माँ शांति की देखभाल के लिए मैं B आपको R महीना और खाना दूँगी। / पैसे शांति जी देंगी? / नहीं, मैं। / मंज़ूर।',
      'W main B, meri maa Shanti ki care ke liye R monthly plus meals dungi. / Shanti ji pay karengi? / nahi main. / done.',
      'W, B here. I’ll pay R monthly and provide meals for looking after my mother Shanti. / Does Shanti pay me? / No, I do. / Agreed.',
    ] },
  { key: 'voice-note', unit: 'fixed_job', trade: 'Electrician', tags: ['haggle'], turns: [
    'W, तार बदलने के X... नहीं, गलत पढ़ लिया। पूरे काम के R दूँगा। / B जी, पिछला संदेश मिटा दूँ? / हाँ। / R मंज़ूर।',
    'W rewiring ka X... sorry galat padha, R lump sum dunga. / B old voice note delete karu? / yes. / R ok.',
    'W, for rewiring I’ll pay X—sorry, wrong line. R for the whole job. / Delete your old recording, B? / Yes. / R works.',
  ] },
]

const languages = ['hindi', 'hinglish', 'english'] as const

export const CHALLENGE: EvalItem[] = scenarios.flatMap(s => languages.flatMap((language, i) =>
  cards.map((card, j): EvalItem => {
    const [W, B] = i === 0 ? hindiNames[j] : [card.worker, card.boss]
    const monthly = s.unit === 'per_month'
    const amount = monthly ? card.monthly : card.daily
    const slots = { W, B, R: (monthly ? card.month : card.day)[i], X: String(monthly ? amount - 1000 : amount + 200) }
    return {
      id: `challenge-${s.key}-${language}-${j + 1}`,
      language,
      transcript: s.turns[i].replace(/\b[WBRX]\b/g, k => slots[k as keyof typeof slots]),
      tags: [...s.tags],
      expected: {
        worker_name: s.names === 'none' || s.names === 'boss' ? null : W,
        employer_name: s.names === 'none' || s.names === 'worker' ? null : B,
        trade: s.trade ? trades[s.trade][i] : null,
        rate_unit: s.unit,
        rate_amount: amount,
        duration: s.duration?.[i] ?? null,
        settlement_day: s.settlement?.[i] ?? null,
        perks: s.perks?.map(p => p[i]) ?? [],
      },
    }
  }),
))
