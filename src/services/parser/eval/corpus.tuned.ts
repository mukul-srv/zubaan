import type { EvalItem } from './corpus'

/**
 * TUNED set: the first holdout (first blind score 75.3% of fields, 7 of 40 fully right), read for error analysis and
 * used to fix the parser, so it is a tuning set now. Written without reading the parser at the time.
 *
 * Every expectation was written by hand BEFORE the parser was run, as a careful human would fill the agreement in.
 * Never edit an expectation to match parser output; only a pure format slip (canonical label spelling for the same
 * meaning) may be corrected. Same conventions as corpus.ts: canonical dictionary labels, trade null when the trade
 * has no dictionary entry, duration null unless a length of work (or "regular / permanent" for monthly jobs) was
 * said, perks include advance and leave, negated perks are absent, Devanagari names stay in Devanagari.
 *
 * Do not tune the parser against these conversations. If a fix is made by reading a holdout failure, move that
 * item to corpus.ts and write a fresh replacement here.
 */
export const TUNED: readonly EvalItem[] = [
  // ---------------------------------------------------------------- Hinglish (romanised, speech-to-text style)
  {
    id: 'x01',
    language: 'hinglish',
    transcript:
      'Haan bhai, main Dinesh hoon, plumber ka kaam karta hoon. Namaste Dinesh, mera naam Kapoor hai. ' +
      'Bathroom mein naya nal aur pipe lagwana hai, leakage bhi hai. Kitna loge? Ek din ka kaam hai, poore kaam ka 2500 lagega. ' +
      'Bahut zyada hai, 1800 mein karo. Chalo 2000 final. Theek hai, 2000 poore kaam ka pakka. Saaman aap le aana. ' +
      'Paisa kaam khatam hone par de dunga.',
    expected: {
      worker_name: 'Dinesh',
      employer_name: 'Kapoor',
      trade: 'Plumbing (Nal ka kaam)',
      rate_amount: 2000,
      rate_unit: 'fixed_job',
      duration: '1 din',
      perks: ['Saamaan employer dega'],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'x02',
    language: 'hinglish',
    transcript:
      'Sahab, mujhe sab Pappu bolte hain, mazdoori karta hoon. Theek hai Pappu, main Verma. Ghar ke peeche malba uthwana hai, ' +
      'teen din lagega. Roz ka kitna? Saat sau rupaye roz. Chhe sau de dunga. Saade chhe sau kar do sahab. ' +
      'Theek hai, saade chhe sau roz pakka, dopahar ka khana yahin milega. Hisaab roz shaam ko kar dena.',
    expected: {
      worker_name: 'Pappu',
      employer_name: 'Verma',
      trade: 'Mazdoori (Labour)',
      rate_amount: 650,
      rate_unit: 'per_day',
      duration: '3 din',
      perks: ['Khana milega'],
      settlement_day: 'Roz shaam (rozana)',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'x03',
    language: 'hinglish',
    transcript:
      'Namaste madam, naam hai Lakshmi, safai ka kaam karti hoon. Main Neha Agarwal, humein roz jhaadu pocha karwana hai. ' +
      'Mahine ka kitna? 4000 lungi. 3500 chalega? Nahi didi, 3800 kar do. Theek hai 3800 mahine ka. ' +
      'Mahine mein chaar chhutti milegi. Salary har mahine ki 5 tareekh ko. Kaam lagatar rahega.',
    expected: {
      worker_name: 'Lakshmi',
      employer_name: 'Neha Agarwal',
      trade: 'Safai (Cleaning)',
      rate_amount: 3800,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['4 chhutti / mahina'],
      settlement_day: 'Har mahine ki 5 tareekh',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'x04',
    language: 'hinglish',
    transcript:
      'Bhaiya main Salim, welding ka kaam karta hoon. Mera naam Gupta hai, chhat pe grill banwani hai, gate bhi theek karna hai. ' +
      'Kitne din? Do din lagenge. Poore kaam ka 6000. 5000 lo. 5500 se kam nahi hoga. Chalo 5500 fix. ' +
      'Advance 1000 abhi de deta hoon, baaki kaam ke baad. Theek hai.',
    expected: {
      worker_name: 'Salim',
      employer_name: 'Gupta',
      trade: null,
      rate_amount: 5500,
      rate_unit: 'fixed_job',
      duration: '2 din',
      perks: ['Advance ₹1,000'],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['unknown-trade', 'advance', 'haggle'],
  },
  {
    id: 'x05',
    language: 'hinglish',
    transcript:
      'Sir main Manoj hoon, driver hoon, das saal se gaadi chala raha hoon. Haan Manoj, main Khanna. ' +
      'Office aane jaane ke liye driver chahiye. Mahine ka kitna loge? Pandrah hazaar. Bahut hai, barah hazaar. ' +
      'Terah hazaar kar dijiye sir. Theek hai terah hazaar mahina. Overtime alag se dunga. Ravivar chhutti rahegi. ' +
      'Salary mahine ke aakhir mein milegi. Permanent naukri hai.',
    expected: {
      worker_name: 'Manoj',
      employer_name: 'Khanna',
      trade: 'Gaadi chalana (Driver)',
      rate_amount: 13000,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['Overtime alag se', 'Ravivar chhutti'],
      settlement_day: 'Mahine ke aakhir mein',
    },
    tags: ['haggle', 'words-number', 'distractor-number'],
  },
  {
    id: 'x06',
    language: 'hinglish',
    transcript:
      'Namaste aunty, main Geeta. Khana banati hoon. Main Mrs. Iyer, subah ka nashta aur dopahar ka khana banana hai. ' +
      'Kitna logi mahine ka? 5000. Theek hai 5000. Rehne ki jagah to nahi milegi, aapko roz aana padega. Haan theek hai. ' +
      'Har hafte paisa de dena. Nahi, mahine mein ek baar dungi, 1 tareekh ko. Theek hai.',
    expected: {
      worker_name: 'Geeta',
      employer_name: 'Mrs. Iyer',
      trade: 'Khana Banana (Cook)',
      rate_amount: 5000,
      rate_unit: 'per_month',
      duration: null,
      perks: [],
      settlement_day: 'Har mahine ki 1 tareekh',
    },
    tags: ['negated-perk', 'digits'],
  },
  {
    id: 'x07',
    language: 'hinglish',
    transcript:
      'Main Raju badhai, furniture repair karta hoon. Accha Raju, mera naam Joshi hai. Teen kursi aur ek table theek karni hai. ' +
      'Kitna? Poore kaam ka aath sau. Saat sau. Theek hai saat sau pachaas. Done, 750 pakka. ' +
      'Ek din ka kaam hai, kal shaam tak ho jayega. Kaam ke baad paise.',
    expected: {
      worker_name: 'Raju',
      employer_name: 'Joshi',
      trade: 'Carpentry (Badhai)',
      rate_amount: 750,
      rate_unit: 'fixed_job',
      duration: '1 din',
      perks: [],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'x08',
    language: 'hinglish',
    transcript:
      'bhaiya putai karwani hai do kamre ki kitna loge roz ka hazaar rupaye roz aath sau chalega nau sau kar do ' +
      'theek hai nau sau roz paka chaar din ka kaam hai chai pani milega shaam ko roz hisaab',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Painting (Putai)',
      rate_amount: 900,
      rate_unit: 'per_day',
      duration: '4 din',
      perks: ['Chai-nashta'],
      settlement_day: 'Roz shaam (rozana)',
    },
    tags: ['no-names', 'lowercase', 'words-number', 'haggle'],
  },
  {
    id: 'x09',
    language: 'hinglish',
    transcript:
      'Namaskar, main Anil, electrician hoon. Main Bansal, naye ghar mein poori wiring karwani hai. Kitne din? Ek hafta lagega. ' +
      'Roz ka bara sau. Hazaar karo. Gyarah sau final. Theek hai gyarah sau roz. Do hazaar advance de raha hoon. ' +
      'Hisaab har Shanivar ko.',
    expected: {
      worker_name: 'Anil',
      employer_name: 'Bansal',
      trade: 'Bijli ka kaam (Electrician)',
      rate_amount: 1100,
      rate_unit: 'per_day',
      duration: '1 hafta',
      perks: ['Advance ₹2,000'],
      settlement_day: 'Har Shanivar',
    },
    tags: ['advance', 'haggle', 'words-number'],
  },
  {
    id: 'x10',
    language: 'hinglish',
    transcript:
      'Ji mujhe Ramu kehte hain, mali ka kaam karta hoon. Theek hai Ramu, main Saxena. Bageeche ki dekhbhaal hafte mein do din. ' +
      'Mahine ka kitna? 3000. 2500 lo. Theek hai 2500 mahina. Paisa har mahine ki 10 tareekh ko. Kaam regular hai.',
    expected: {
      worker_name: 'Ramu',
      employer_name: 'Saxena',
      trade: 'Bagvani (Mali)',
      rate_amount: 2500,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: [],
      settlement_day: 'Har mahine ki 10 tareekh',
    },
    tags: ['haggle', 'digits', 'distractor-number'],
  },
  {
    id: 'x11',
    language: 'hinglish',
    transcript:
      'Seth ji, main Kalu, raj mistri hoon. Mera naam Vikram Thakur hai, deewar aur chhat ka kaam hai, ek mahina lagega. ' +
      'Roz ka kitna? Aath sau. Saat sau milega. Saade saat sau kar do. Theek hai 750 roz. ' +
      'Site pe rehne ki jagah milegi aur khana bhi. Hisaab har hafte.',
    expected: {
      worker_name: 'Kalu',
      employer_name: 'Vikram Thakur',
      trade: 'Chinai (Mason)',
      rate_amount: 750,
      rate_unit: 'per_day',
      duration: '1 mahina',
      perks: ['Rehne ki jagah', 'Khana milega'],
      settlement_day: 'Har hafte',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'x12',
    language: 'hinglish',
    transcript:
      'Didi main Farzana, silai karti hoon. Main Pooja. Shaadi ke liye paanch blouse silwane hain. Ek ka kitna? ' +
      'Ek ka teen sau, paanch ka pandrah sau. Barah sau mein karo. Terah sau final. Theek hai terah sau sab ka. ' +
      'Paanch din mein de dena. Kapda mera hai. Paisa delivery pe.',
    expected: {
      worker_name: 'Farzana',
      employer_name: 'Pooja',
      trade: 'Silai (Tailor)',
      rate_amount: 1300,
      rate_unit: 'fixed_job',
      duration: '5 din',
      perks: ['Saamaan employer dega'],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'words-number', 'distractor-number'],
  },
  {
    id: 'x13',
    language: 'hinglish',
    transcript:
      'Namaste, main Shanti hoon, buzurgon ki dekhbhaal karti hoon. Main Arora, mere papa ke liye din bhar ki dekhbhaal chahiye. ' +
      'Mahine ka kitna? Baarah hazaar. Das hazaar. Gyarah hazaar kar lijiye. Theek hai gyarah hazaar mahina. ' +
      'Khana yahin milega, aane jaane ka kiraya bhi dunga. Teen mahine ke liye chahiye. Salary 7 tareekh ko.',
    expected: {
      worker_name: 'Shanti',
      employer_name: 'Arora',
      trade: 'Dekhbhal (Caretaker)',
      rate_amount: 11000,
      rate_unit: 'per_month',
      duration: '3 mahine',
      perks: ['Khana milega', 'Aane-jaane ka kiraya'],
      settlement_day: 'Har mahine ki 7 tareekh',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'x14',
    language: 'hinglish',
    transcript:
      'Sahab main Bahadur, chaukidar ka kaam karta hoon. Main Malhotra, society ka secretary. Raat ki duty hai. ' +
      'Mahine ka 9000 denge. 10000 do sahab. 9500 final. Theek hai 9500. Bonus Diwali pe milega. Mahine mein do chhutti. ' +
      'Pakki naukri hai. Salary mahine ke aakhir mein.',
    expected: {
      worker_name: 'Bahadur',
      employer_name: 'Malhotra',
      trade: 'Chaukidari (Guard)',
      rate_amount: 9500,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['Bonus / Inaam', '2 chhutti / mahina'],
      settlement_day: 'Mahine ke aakhir mein',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'x15',
    language: 'hinglish',
    transcript:
      'Haan ji, AC service ke liye aaya hoon, mera naam Imtiaz. Main Rao, do AC ki servicing karni hai. Dono ka kitna? ' +
      'Ek ka 600, dono ka 1200. Hazaar mein karo. Chalo 1100. Theek hai 1100 dono ka. Kaam ke baad cash dunga.',
    expected: {
      worker_name: 'Imtiaz',
      employer_name: 'Rao',
      trade: null,
      rate_amount: 1100,
      rate_unit: 'fixed_job',
      duration: null,
      perks: [],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['unknown-trade', 'haggle', 'distractor-number'],
  },
  {
    id: 'x16',
    language: 'hinglish',
    transcript:
      'Main Kamla, bartan aur safai ka kaam karti hoon. Mera naam Rina Das hai. Roz subah do ghante aana hai. ' +
      'Mahine ka 3000? Haan 3000 theek hai. Chai nashta nahi milega, pehle bata deti hoon. Koi baat nahi. ' +
      'Ek chhutti har Ravivar. Paisa har mahine 1 tareekh ko. Kaam regular rahega.',
    expected: {
      worker_name: 'Kamla',
      employer_name: 'Rina Das',
      trade: 'Safai (Cleaning)',
      rate_amount: 3000,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['Ravivar chhutti'],
      settlement_day: 'Har mahine ki 1 tareekh',
    },
    tags: ['negated-perk', 'digits'],
  },

  // ---------------------------------------------------------------- Hindi (Devanagari)
  {
    id: 'x17',
    language: 'hindi',
    transcript:
      'नमस्ते साहब, मैं मुकेश हूँ, पेंटर हूँ। अच्छा मुकेश, मेरा नाम चौहान है। पूरे घर की पुताई करवानी है, पाँच दिन लगेंगे। ' +
      'रोज़ का कितना लोगे? एक हज़ार रुपये। आठ सौ दूँगा। नौ सौ कर दीजिए। ठीक है, नौ सौ रोज़ पक्का। ' +
      'पेंट और सामान मेरा रहेगा। हिसाब काम पूरा होने पर करूँगा।',
    expected: {
      worker_name: 'मुकेश',
      employer_name: 'चौहान',
      trade: 'पुताई (पेंटिंग)',
      rate_amount: 900,
      rate_unit: 'per_day',
      duration: '5 दिन',
      perks: ['सामान मालिक देगा'],
      settlement_day: 'काम पूरा होने पर',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'x18',
    language: 'hindi',
    transcript:
      'मुझे सब छोटू कहते हैं, मज़दूरी करता हूँ। ठीक है छोटू, मैं यादव। गोदाम में बोरियाँ उठानी हैं, दो दिन का काम है। ' +
      'रोज़ का 600 रुपये। 500 ले लो। 550 फाइनल। ठीक है 550 रोज़। दोपहर का खाना मिलेगा। पैसे रोज़ शाम को।',
    expected: {
      worker_name: 'छोटू',
      employer_name: 'यादव',
      trade: 'मज़दूरी',
      rate_amount: 550,
      rate_unit: 'per_day',
      duration: '2 दिन',
      perks: ['खाना मिलेगा'],
      settlement_day: 'रोज़ शाम',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'x19',
    language: 'hindi',
    transcript:
      'नाम है सरिता, खाना बनाती हूँ। मैं श्रीमती गुप्ता। हमें रात का खाना बनवाना है। महीने का कितना? चार हज़ार। ' +
      'साढ़े तीन हज़ार। चलो पौने चार हज़ार। ठीक है, 3750 महीना पक्का। महीने में दो छुट्टी मिलेगी। ' +
      'तनख्वाह हर महीने की 3 तारीख को। काम लगातार रहेगा।',
    expected: {
      worker_name: 'सरिता',
      employer_name: 'श्रीमती गुप्ता',
      trade: 'खाना बनाना (रसोइया)',
      rate_amount: 3750,
      rate_unit: 'per_month',
      duration: 'लगातार (महीने-दर-महीने)',
      perks: ['2 छुट्टी / महीना'],
      settlement_day: 'हर महीने की 3 तारीख',
    },
    tags: ['haggle', 'words-number', 'digits'],
  },
  {
    id: 'x20',
    language: 'hindi',
    transcript:
      'मैं असलम, बढ़ई का काम करता हूँ। मेरा नाम मल्होत्रा है। दरवाज़े और खिड़कियाँ बदलनी हैं। पूरे काम का कितना? ' +
      'पंद्रह हज़ार। बारह हज़ार में करो। तेरह हज़ार से कम नहीं। ठीक है, तेरह हज़ार पूरा काम। ' +
      'तीन हज़ार एडवांस अभी दे देता हूँ। एक हफ़्ता लगेगा। बाकी काम पूरा होने पर।',
    expected: {
      worker_name: 'असलम',
      employer_name: 'मल्होत्रा',
      trade: 'बढ़ईगिरी (कारपेंटरी)',
      rate_amount: 13000,
      rate_unit: 'fixed_job',
      duration: '1 हफ़्ता',
      perks: ['एडवांस ₹3,000'],
      settlement_day: 'काम पूरा होने पर',
    },
    tags: ['haggle', 'advance', 'words-number'],
  },
  {
    id: 'x21',
    language: 'hindi',
    transcript:
      'जी, मैं प्लंबर हूँ, नाम रफ़ीक़। मैं शर्मा। किचन का सिंक और पाइप ठीक करना है। कितना लगेगा? पूरे काम का बारह सौ। ' +
      'एक हज़ार। ठीक है, एक हज़ार पूरे काम का। सामान आप ले आइए। पैसे काम के बाद।',
    expected: {
      worker_name: 'रफ़ीक़',
      employer_name: 'शर्मा',
      trade: 'प्लंबिंग (नल का काम)',
      rate_amount: 1000,
      rate_unit: 'fixed_job',
      duration: null,
      perks: ['सामान मालिक देगा'],
      settlement_day: 'काम पूरा होने पर',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'x22',
    language: 'hindi',
    transcript:
      'नमस्कार, मेरा नाम सुरेश है, बिजली का काम करता हूँ। मैं वर्मा। दुकान में नई वायरिंग करवानी है, चार दिन का काम है। ' +
      'रोज़ का कितना? 1200 रुपये। 1000 दूँगा। 1100 कर दीजिए। ठीक है 1100 रोज़। चाय नाश्ता मिलेगा। हिसाब शनिवार को।',
    expected: {
      worker_name: 'सुरेश',
      employer_name: 'वर्मा',
      trade: 'बिजली का काम',
      rate_amount: 1100,
      rate_unit: 'per_day',
      duration: '4 दिन',
      perks: ['चाय-नाश्ता'],
      settlement_day: 'शनिवार',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'x23',
    language: 'hindi',
    transcript:
      'साहब, मैं जगदीश, ड्राइवर हूँ। मैं कपूर, मेरे बच्चों को स्कूल छोड़ना है। महीने का कितना? 14000। 12000। ' +
      '13000 फाइनल। ठीक है 13000 महीना। रविवार छुट्टी रहेगी। ओवरटाइम अलग से मिलेगा। तनख्वाह महीने के आख़िर में। पक्की नौकरी है।',
    expected: {
      worker_name: 'जगदीश',
      employer_name: 'कपूर',
      trade: 'गाड़ी चलाना (ड्राइवर)',
      rate_amount: 13000,
      rate_unit: 'per_month',
      duration: 'लगातार (महीने-दर-महीने)',
      perks: ['रविवार छुट्टी', 'ओवरटाइम अलग से'],
      settlement_day: 'महीने के आख़िर में',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'x24',
    language: 'hindi',
    transcript:
      'मैं रामलाल, माली हूँ। मैं सिंह, फ़ार्महाउस का बगीचा संभालना है। महीने का 6000। 5000। 5500 पक्का। ' +
      'खाना नहीं मिलेगा, रहने की जगह मिलेगी। दो महीने का काम है। पैसे हर महीने की 1 तारीख को।',
    expected: {
      worker_name: 'रामलाल',
      employer_name: 'सिंह',
      trade: 'बाग़वानी (माली)',
      rate_amount: 5500,
      rate_unit: 'per_month',
      duration: '2 महीने',
      perks: ['रहने की जगह'],
      settlement_day: 'हर महीने की 1 तारीख',
    },
    tags: ['haggle', 'negated-perk', 'digits'],
  },
  {
    id: 'x25',
    language: 'hindi',
    transcript:
      'मैं धोबी हूँ, नाम गणेश। मैं मिश्रा। रोज़ के कपड़े प्रेस करने हैं। महीने का कितना? 1500। 1200। ठीक है 1300 पक्का। ' +
      'पैसे महीने के आख़िर में। काम लगातार रहेगा।',
    expected: {
      worker_name: 'गणेश',
      employer_name: 'मिश्रा',
      trade: null,
      rate_amount: 1300,
      rate_unit: 'per_month',
      duration: 'लगातार (महीने-दर-महीने)',
      perks: [],
      settlement_day: 'महीने के आख़िर में',
    },
    tags: ['unknown-trade', 'haggle', 'digits'],
  },
  {
    id: 'x26',
    language: 'hindi',
    transcript:
      'हमें बच्चे की देखभाल के लिए आया चाहिए। महीने का कितना लोगी? आठ हज़ार। सात हज़ार दूँगी। साढ़े सात हज़ार कर दीजिए। ' +
      'ठीक है, साढ़े सात हज़ार महीना। खाना और रहने की जगह यहीं मिलेगी। तनख्वाह हर महीने की 5 तारीख को।',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'देखभाल',
      rate_amount: 7500,
      rate_unit: 'per_month',
      duration: null,
      perks: ['खाना मिलेगा', 'रहने की जगह'],
      settlement_day: 'हर महीने की 5 तारीख',
    },
    tags: ['no-names', 'haggle', 'words-number'],
  },
  {
    id: 'x27',
    language: 'hindi',
    transcript:
      'राम राम, मैं भोला, राजमिस्त्री हूँ। मैं दीपक ठाकुर, मकान बनवाना है, तीन महीने का काम है। रोज़ का कितना? 900। 800। ' +
      '850 पक्का। काम समय पर खत्म हुआ तो बोनस मिलेगा। हिसाब हर हफ़्ते।',
    expected: {
      worker_name: 'भोला',
      employer_name: 'दीपक ठाकुर',
      trade: 'चिनाई (राजमिस्त्री)',
      rate_amount: 850,
      rate_unit: 'per_day',
      duration: '3 महीने',
      perks: ['बोनस / इनाम'],
      settlement_day: 'हर हफ़्ते',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'x28',
    language: 'hindi',
    transcript:
      'नमस्ते दीदी, मैं ममता, झाड़ू पोछा बर्तन करती हूँ। मैं नेहा। हफ़्ते में छह दिन आना है। महीने का पाँच हज़ार। चार हज़ार। ' +
      'साढ़े चार हज़ार फाइनल। ठीक है। आने-जाने का किराया मैं दूँगी। हर महीने की 2 तारीख को पैसे। काम रेगुलर रहेगा।',
    expected: {
      worker_name: 'ममता',
      employer_name: 'नेहा',
      trade: 'सफ़ाई',
      rate_amount: 4500,
      rate_unit: 'per_month',
      duration: 'लगातार (महीने-दर-महीने)',
      perks: ['आने-जाने का किराया'],
      settlement_day: 'हर महीने की 2 तारीख',
    },
    tags: ['haggle', 'words-number', 'distractor-number'],
  },

  // ---------------------------------------------------------------- Indian English
  {
    id: 'x29',
    language: 'english',
    transcript:
      "Hi, this is Ravi, I'm a painter. Hello Ravi, I'm Mr. Fernandes. I want my living room and balcony painted. " +
      "How long? Around four days. Your rate? 1000 a day. That's high, 800? Let's settle at 900 sir. Fine, 900 per day. " +
      "I'll provide the paint and brushes. I'll pay you when the job is done.",
    expected: {
      worker_name: 'Ravi',
      employer_name: 'Mr. Fernandes',
      trade: 'Painting',
      rate_amount: 900,
      rate_unit: 'per_day',
      duration: '4 days',
      perks: ['Materials by employer'],
      settlement_day: 'On job completion',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'x30',
    language: 'english',
    transcript:
      "Good morning madam, people call me Babli, I do cooking. Good morning, I'm Anita Menon. I need lunch and dinner " +
      'cooked for three people. How much monthly? Seven thousand. Six thousand is my budget. Make it six and a half. ' +
      "OK, 6500 per month. You'll get two days off a month. Salary on the 1st of every month. It's a long term job.",
    expected: {
      worker_name: 'Babli',
      employer_name: 'Anita Menon',
      trade: 'Cooking',
      rate_amount: 6500,
      rate_unit: 'per_month',
      duration: 'Ongoing (month-to-month)',
      perks: ['2 days off / month'],
      settlement_day: '1st of every month',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'x31',
    language: 'english',
    transcript:
      "My name is Joseph, I'm a carpenter. I'm Kumar. I need a bed and a wardrobe made. What will the whole job cost? " +
      'Twenty five thousand. Too much, twenty thousand. Twenty two thousand final. Done, 22000 for the full job. ' +
      "I'll give you 5000 advance today. It'll take two weeks. Balance after completion.",
    expected: {
      worker_name: 'Joseph',
      employer_name: 'Kumar',
      trade: 'Carpentry',
      rate_amount: 22000,
      rate_unit: 'fixed_job',
      duration: '2 weeks',
      perks: ['Advance ₹5,000'],
      settlement_day: 'On job completion',
    },
    tags: ['haggle', 'advance', 'words-number'],
  },
  {
    id: 'x32',
    language: 'english',
    transcript:
      'Hello, the kitchen tap is leaking and the drain is blocked. I can fix it, the whole job will be 800 rupees. ' +
      'Can you do 600? 700 last. OK, 700 for the whole thing. Pay after the work.',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Plumbing',
      rate_amount: 700,
      rate_unit: 'fixed_job',
      duration: null,
      perks: [],
      settlement_day: 'On job completion',
    },
    tags: ['no-names', 'haggle', 'digits'],
  },
  {
    id: 'x33',
    language: 'english',
    transcript:
      "Hi, I'm Sandeep, electrician. Hi Sandeep, this is Priya. Need new fans and lights installed in three rooms. " +
      "Two days work. 1500 per day. Can we do 1200? 1300 final madam. OK, 1300 a day. Lunch will be provided. I'll pay every evening.",
    expected: {
      worker_name: 'Sandeep',
      employer_name: 'Priya',
      trade: 'Electrical work',
      rate_amount: 1300,
      rate_unit: 'per_day',
      duration: '2 days',
      perks: ['Meals included'],
      settlement_day: 'Every evening (daily)',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'x34',
    language: 'english',
    transcript:
      "Hello sir, Mohan here, I do AC repair. I'm Reddy, my split AC is not cooling. Gas refill and service, " +
      'the whole job is 2500. 2000? Okay, 2200. Fine, 2200 total. Pay on completion.',
    expected: {
      worker_name: 'Mohan',
      employer_name: 'Reddy',
      trade: null,
      rate_amount: 2200,
      rate_unit: 'fixed_job',
      duration: null,
      perks: [],
      settlement_day: 'On job completion',
    },
    tags: ['unknown-trade', 'haggle', 'digits'],
  },
  {
    id: 'x35',
    language: 'english',
    transcript:
      "I'm Harpreet, I've been driving for 8 years. I'm Mrs. D'Souza. I need a driver for the family car. Monthly salary? " +
      "18000. 15000. 16000 final. OK, 16000 per month. No accommodation, you'll have to come daily. Sunday off. " +
      'Overtime paid extra. Salary at the end of the month. Permanent job.',
    expected: {
      worker_name: 'Harpreet',
      employer_name: "Mrs. D'Souza",
      trade: 'Driving',
      rate_amount: 16000,
      rate_unit: 'per_month',
      duration: 'Ongoing (month-to-month)',
      perks: ['Sunday off', 'Overtime paid extra'],
      settlement_day: 'End of the month',
    },
    tags: ['haggle', 'negated-perk', 'distractor-number', 'digits'],
  },
  {
    id: 'x36',
    language: 'english',
    transcript:
      "Good evening, my name is Ramesh Thapa, I work as a security guard. I'm the owner, Mr. Batra. Night shift, twelve hours. " +
      "What's the monthly pay? Eleven thousand. Can you do ten? Ten thousand five hundred, final. Okay, 10500 a month. " +
      "You'll get a festival bonus. Paid on the 7th of every month. This is a regular job.",
    expected: {
      worker_name: 'Ramesh Thapa',
      employer_name: 'Mr. Batra',
      trade: 'Security guard',
      rate_amount: 10500,
      rate_unit: 'per_month',
      duration: 'Ongoing (month-to-month)',
      perks: ['Bonus'],
      settlement_day: '7th of every month',
    },
    tags: ['haggle', 'words-number', 'distractor-number'],
  },
  {
    id: 'x37',
    language: 'english',
    transcript:
      "Hello, I'm Babu, the gardener. Hi Babu, I'm Sharon. Three days of work clearing the garden. 700 a day. 600? " +
      "650 then. OK, 650 per day. Tea and breakfast included. I'll pay you on Saturday.",
    expected: {
      worker_name: 'Babu',
      employer_name: 'Sharon',
      trade: 'Gardening',
      rate_amount: 650,
      rate_unit: 'per_day',
      duration: '3 days',
      perks: ['Tea & breakfast'],
      settlement_day: 'Saturday',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'x38',
    language: 'english',
    transcript:
      "I'm Mary, a nurse attendant, I take care of elderly people. I'm Mr. Chatterjee, my mother needs day care. " +
      "One month for now. 15000 per month. 13000? 14000 final sir. OK, 14000 per month. I'll give travel allowance too. " +
      'Salary at the end of the month.',
    expected: {
      worker_name: 'Mary',
      employer_name: 'Mr. Chatterjee',
      trade: 'Caregiving',
      rate_amount: 14000,
      rate_unit: 'per_month',
      duration: '1 month',
      perks: ['Travel allowance'],
      settlement_day: 'End of the month',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'x39',
    language: 'english',
    transcript:
      'hello sir my name is sunil i am a labourer ok sunil i am contractor pandey we need helpers at the site for ten days ' +
      'wage is 600 per day 700 sir ok final 650 per day food and stay at site weekly payment',
    expected: {
      worker_name: 'Sunil',
      employer_name: 'Pandey',
      trade: 'General labour',
      rate_amount: 650,
      rate_unit: 'per_day',
      duration: '10 days',
      perks: ['Meals included', 'Accommodation'],
      settlement_day: 'Every week',
    },
    tags: ['lowercase', 'haggle', 'digits'],
  },
  {
    id: 'x40',
    language: 'english',
    transcript:
      "Hello, I'm Prakash, mason. I'm Iqbal. I need a compound wall built, should take a week. Rate? 1000 a day. 850? " +
      "Can't do below 950. Okay, 950 per day, final. We won't provide tea or food. That's fine. Pay every week.",
    expected: {
      worker_name: 'Prakash',
      employer_name: 'Iqbal',
      trade: 'Masonry',
      rate_amount: 950,
      rate_unit: 'per_day',
      duration: '1 week',
      perks: [],
      settlement_day: 'Every week',
    },
    tags: ['haggle', 'negated-perk', 'digits'],
  },
]
