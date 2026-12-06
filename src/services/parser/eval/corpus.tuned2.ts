import type { EvalItem } from './corpus'

/**
 * TUNED 2: 40 conversations written blind (first score 80.3% of fields, 9 of 40 fully right), then read for error
 * analysis, so they are a tuning set now. Written without reading the parser, its rules or its tests.
 * Every expectation was written by hand as a careful human would fill the agreement in. Never edit an expectation
 * to match parser output; only a pure format slip (canonical label spelling for the same meaning) may be corrected.
 * Same conventions as corpus.holdout.ts: canonical dictionary labels, trade null when the trade has no dictionary
 * entry, duration null unless a length of work (or "regular / permanent" for monthly jobs) was said, perks include
 * advance and leave, negated perks are absent, Devanagari names stay in Devanagari. Names spoken only as an address
 * ("Sunita didi", "Sharma ji") are labelled with the bare name.
 *
 * Do not tune the parser against these conversations. If a fix is made by reading a holdout failure, move that
 * item to corpus.ts and write a fresh replacement here.
 */
export const TUNED2: readonly EvalItem[] = [
  // ---------------------------------------------------------------- Hinglish (romanised, speech-to-text style)
  {
    id: 'y01',
    language: 'hinglish',
    transcript:
      'Pranam bhaiya, kaam mil sakta hai kya? Haan, tum kya karte ho? Bijli ka kaam, electrician hoon. Naam kya hai? Arjun. ' +
      'Arjun, ghar ki wiring badalni hai, teen din lagenge. Din ka kitna loge? Nau sau. Aath sau doonga. Chalo 850 roz. ' +
      'Theek hai. Chai paani milega. Hisaab har Shanivar. Aur haan, yaad rakhna, Bhatia ka ghar hai, gali ke aakhir mein.',
    expected: {
      worker_name: 'Arjun',
      employer_name: 'Bhatia',
      trade: 'Bijli ka kaam (Electrician)',
      rate_amount: 850,
      rate_unit: 'per_day',
      duration: '3 din',
      perks: ['Chai-nashta'],
      settlement_day: 'Shanivar',
    },
    tags: ['haggle', 'digits', 'words-number'],
  },
  {
    id: 'y02',
    language: 'hinglish',
    transcript:
      'Sharma ji namaste, main Imran, tile lagane ka kaam karta hoon. Haan Imran, kitchen ke farsh mein tile lagani hai. ' +
      'Kitne din? Chaar din. Roz ka kitna? Hazaar. Bahut hai, 700 doonga. Aath sau kar dijiye. Chalo 800 roz. ' +
      'Aane jaane ka kiraya bhi doonga.',
    expected: {
      worker_name: 'Imran',
      employer_name: 'Sharma',
      trade: null,
      rate_amount: 800,
      rate_unit: 'per_day',
      duration: '4 din',
      perks: ['Aane-jaane ka kiraya'],
      settlement_day: null,
    },
    tags: ['haggle', 'unknown-trade', 'address-names'],
  },
  {
    id: 'y03',
    language: 'hinglish',
    transcript:
      'Namaste, Mrs. Dsouza bol rahi hoon, bujurg ki dekhbhal ke liye ek aadmi chahiye. Ji main kar sakta hoon, pehle bhi kiya hai. ' +
      'Mahine ka kitna? Aath hazaar. Chhe hazaar de sakti hoon. Saat hazaar kar do madam. Theek hai saat hazaar mahina. ' +
      'Mahine mein chaar chhutti milegi. Paisa mahine ke aakhir mein. Regular kaam hai.',
    expected: {
      worker_name: null,
      employer_name: 'Mrs. Dsouza',
      trade: 'Dekhbhal (Caretaker)',
      rate_amount: 7000,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['4 chhutti / mahina'],
      settlement_day: 'Mahine ke aakhir mein',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'y04',
    language: 'hinglish',
    transcript:
      'Bhaiya site pe kaam mil jayega? Kallu naam hai mera, mazdoori karta hoon. Mera naam Raghav Singh, eent aur ret uthani hai, paanch din. ' +
      'Roz ka? Saade chhe sau lunga. 550 doonga. 600 pakka. Theek hai. Paanch sau advance abhi le lo. Hisaab har hafte.',
    expected: {
      worker_name: 'Kallu',
      employer_name: 'Raghav Singh',
      trade: 'Mazdoori (Labour)',
      rate_amount: 600,
      rate_unit: 'per_day',
      duration: '5 din',
      perks: ['Advance ₹500'],
      settlement_day: 'Har hafte',
    },
    tags: ['haggle', 'advance', 'words-number', 'digits'],
  },
  {
    id: 'y05',
    language: 'hinglish',
    transcript:
      'Sir main Bablu hoon, gaadi chalata hoon. Mujhe Jaipur jana hai ek din ke liye, shaadi mein. Poore din ka kitna loge? Do hazaar. ' +
      'Pandrah sau chalega? Atthara sau final. Theek hai. Khana bhi milega. Paisa kaam hone ke baad.',
    expected: {
      worker_name: 'Bablu',
      employer_name: null,
      trade: 'Gaadi chalana (Driver)',
      rate_amount: 1800,
      rate_unit: 'fixed_job',
      duration: '1 din',
      perks: ['Khana milega'],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'y06',
    language: 'hinglish',
    transcript:
      'Bhabhi ji namaste, mali ka kaam dekhta hoon, sab mujhe Ramesh bulate hain. Haan Ramesh, mera naam Mrs. Joshi hai, bagiche ki dekhbhal karni hai. ' +
      'Mahine ka kitna? Dedh hazaar. Do hazaar lunga. Atthara sau. Chalo atthara sau mahina. Khana nahi milega, chai pila dungi. ' +
      'Mahine ke aakhir mein paisa. Kaam lambe samay ka hai.',
    expected: {
      worker_name: 'Ramesh',
      employer_name: 'Mrs. Joshi',
      trade: 'Bagvani (Mali)',
      rate_amount: 1800,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['Chai-nashta'],
      settlement_day: 'Mahine ke aakhir mein',
    },
    tags: ['haggle', 'words-number', 'negated-perk'],
  },
  {
    id: 'y07',
    language: 'hinglish',
    transcript:
      'Hello aunty, main Pinky hun, ghar ki safai karungi. Kal ka kaam hai, ek din ka. Poore ghar ka paanch sau? Nahi char sau. ' +
      'Nahi nahi sorry, saade chaar sau. Theek hai 450 pakka. Dopahar ka khana milega. Paisa poore kaam ka kaam hone par.',
    expected: {
      worker_name: 'Pinky',
      employer_name: null,
      trade: 'Safai (Cleaning)',
      rate_amount: 450,
      rate_unit: 'fixed_job',
      duration: '1 din',
      perks: ['Khana milega'],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'words-number', 'digits'],
  },
  {
    id: 'y08',
    language: 'hinglish',
    transcript:
      'bhaiya ac ki gas bharwani hai aur service bhi karni hai. ho jayega sir. poore kaam ka kitna lagega. teen hazaar lagega sir. ' +
      'dhai hazaar kar lo. 2700 final. chalo theek hai 2700 poore kaam ka. saman mera hi rahega. paisa kaam hone par.',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: null,
      rate_amount: 2700,
      rate_unit: 'fixed_job',
      duration: null,
      perks: [],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['no-names', 'lowercase', 'unknown-trade', 'haggle', 'words-number'],
  },
  {
    id: 'y09',
    language: 'hinglish',
    transcript:
      'Society ke liye chaukidar chahiye, raat ki duty. Main Hari Prasad, secretary. Ji, main Kailash. Mahine ka kitna? Aath hazaar. ' +
      'Nau hazaar de do sahab. Chalo nau hazaar. Do hazaar advance abhi dunga. Mahine mein char chhutti. Salary har mahine ki 10 tareekh ko. ' +
      'Naukri pakki hai.',
    expected: {
      worker_name: 'Kailash',
      employer_name: 'Hari Prasad',
      trade: 'Chaukidari (Guard)',
      rate_amount: 9000,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['Advance ₹2,000', '4 chhutti / mahina'],
      settlement_day: 'Har mahine ki 10 tareekh',
    },
    tags: ['haggle', 'advance', 'words-number', 'digits'],
  },
  {
    id: 'y10',
    language: 'hinglish',
    transcript:
      'Madam, Rani Malik ke yahan se aapka number mila. Boutique ke kapde silne hain na? Haan ji. Aap kaun? Mujhe sab Zainab bulate hain, silai aati hai. ' +
      'Das din ka kaam hai, roz ka paanch sau dungi. Chhe sau lungi. 550 theek hai? Haan chalo. Chai nashta dungi. Paisa roz shaam ko.',
    expected: {
      worker_name: 'Zainab',
      employer_name: null,
      trade: 'Silai (Tailor)',
      rate_amount: 550,
      rate_unit: 'per_day',
      duration: '10 din',
      perks: ['Chai-nashta'],
      settlement_day: 'Roz shaam (rozana)',
    },
    tags: ['haggle', 'digits', 'words-number'],
  },
  {
    id: 'y11',
    language: 'hinglish',
    transcript:
      'Kaun bol raha hai? Pappu plumber. Haan Pappu, kal wala nal ka kaam. Kitna lagega? Do hazaar. Main teen hazaar loonga. ' +
      'Dhai hazaar. Nahi 2200 se zyada nahi. Chalo 2500 final. Fitting main laaunga. Kaam hone par paisa. Chopra sahab ka naam bata dena gate pe.',
    expected: {
      worker_name: 'Pappu',
      employer_name: 'Chopra',
      trade: 'Plumbing (Nal ka kaam)',
      rate_amount: 2500,
      rate_unit: 'fixed_job',
      duration: null,
      perks: [],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'digits', 'words-number'],
  },
  {
    id: 'y12',
    language: 'hinglish',
    transcript:
      'Meri umar 45 saal hai, 20 saal se carpenter ka kaam kar raha hoon, naam Yusuf hai. Almirah ki repair karni hai, 3 din lagenge. ' +
      'Roz ka 1200. 1000 loonga. Chalo 1100. Main Deshmukh bol raha hoon, theek hai 1100 roz. Khana milega, advance nahi dunga. Hisaab Shukravar ko.',
    expected: {
      worker_name: 'Yusuf',
      employer_name: 'Deshmukh',
      trade: 'Carpentry (Badhai)',
      rate_amount: 1100,
      rate_unit: 'per_day',
      duration: '3 din',
      perks: ['Khana milega'],
      settlement_day: 'Shukravar',
    },
    tags: ['haggle', 'digits', 'distractor-number', 'negated-perk'],
  },
  {
    id: 'y13',
    language: 'hinglish',
    transcript:
      'Madam main Narayan, society mein chaukidari karta hoon. Main Pratibha Rao. Raat ki duty hai, mahine ka dus hazaar. ' +
      'Nau hazaar final. Theek hai nau hazaar. Rehne ki jagah nahi dungi. Ravivar chhutti rahegi. Salary mahine ke aakhir mein. Naukri pakki hai.',
    expected: {
      worker_name: 'Narayan',
      employer_name: 'Pratibha Rao',
      trade: 'Chaukidari (Guard)',
      rate_amount: 9000,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['Ravivar chhutti'],
      settlement_day: 'Mahine ke aakhir mein',
    },
    tags: ['haggle', 'words-number', 'negated-perk'],
  },
  {
    id: 'y14',
    language: 'hinglish',
    transcript:
      'Mistri Ganesh bol raha hoon, deewar chunni hai na? Haan, yeh Thakur ka ghar hai, deewar yahan tak banani hai. Das din lagenge. ' +
      'Poore kaam ka 15000. Barah hazaar doonga. Saade terah hazaar. Theek hai 13500 poore kaam ka. Chai nashta aur khana milega. Kaam pura hone par paisa.',
    expected: {
      worker_name: 'Ganesh',
      employer_name: 'Thakur',
      trade: 'Chinai (Mason)',
      rate_amount: 13500,
      rate_unit: 'fixed_job',
      duration: '10 din',
      perks: ['Chai-nashta', 'Khana milega'],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'digits', 'words-number'],
  },
  {
    id: 'y15',
    language: 'hinglish',
    transcript:
      'Sunita didi, mujhe Bhola kehte hain, mazdoor hoon. Haan Bhola, dukaan ka saaman utarna hai, kal ek din. Kitna loge? 500 rupaye. ' +
      '400 se zyada nahi. Chalo 450. Theek hai 450 roz. Daily hisaab shaam ko.',
    expected: {
      worker_name: 'Bhola',
      employer_name: 'Sunita',
      trade: 'Mazdoori (Labour)',
      rate_amount: 450,
      rate_unit: 'per_day',
      duration: '1 din',
      perks: [],
      settlement_day: 'Roz shaam (rozana)',
    },
    tags: ['haggle', 'digits', 'address-names'],
  },
  {
    id: 'y16',
    language: 'hinglish',
    transcript:
      'Khana banane aati hai mujhe, subah shaam dono time. Kamla naam hai. Kamla, tum kitna logi? Chhe hazaar. Paanch hazaar doongi. ' +
      'Saade paanch? Nahi saat hazaar se kam nahi, abhi chhe hazaar bola tha, galti ho gayi. Chalo chhe hazaar pakka. Rehne ki jagah aur khana milega. ' +
      'Hisaab 1 tareekh ko. Mrs. Banerjee ka ghar hai, regular kaam hai.',
    expected: {
      worker_name: 'Kamla',
      employer_name: 'Mrs. Banerjee',
      trade: 'Khana Banana (Cook)',
      rate_amount: 6000,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['Rehne ki jagah', 'Khana milega'],
      settlement_day: 'Har mahine ki 1 tareekh',
    },
    tags: ['haggle', 'words-number', 'digits'],
  },

  // ---------------------------------------------------------------- Hindi (Devanagari)
  {
    id: 'y17',
    language: 'hindi',
    transcript:
      'अरे शर्मा जी, राम राम। मैं बिरजू, प्लंबर का काम करता हूँ। हाँ बिरजू, रसोई का नल बदलना है। कितना लगेगा? पूरे काम का डेढ़ हज़ार। ' +
      'हज़ार दूँगा। बारह सौ पक्का। ठीक है। पैसे काम होने पर।',
    expected: {
      worker_name: 'बिरजू',
      employer_name: 'शर्मा',
      trade: 'प्लंबिंग (नल का काम)',
      rate_amount: 1200,
      rate_unit: 'fixed_job',
      duration: null,
      perks: [],
      settlement_day: 'काम पूरा होने पर',
    },
    tags: ['haggle', 'words-number', 'address-names'],
  },
  {
    id: 'y18',
    language: 'hindi',
    transcript:
      'मेरा नाम गोपाल है, पेंटर हूँ। दो कमरे रंगने हैं, छह दिन लगेंगे। रोज़ के नौ सौ। आठ सौ से ऊपर नहीं। साढ़े आठ सौ ठीक है। ' +
      'चाय-नाश्ता मिलेगा। हिसाब हर हफ़्ते।',
    expected: {
      worker_name: 'गोपाल',
      employer_name: null,
      trade: 'पुताई (पेंटिंग)',
      rate_amount: 850,
      rate_unit: 'per_day',
      duration: '6 दिन',
      perks: ['चाय-नाश्ता'],
      settlement_day: 'हर हफ़्ते',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'y19',
    language: 'hindi',
    transcript:
      'मैं कौशल्या, सफ़ाई करती हूँ। मैं श्रीमती वर्मा। रोज़ झाड़ू-पोछा और बर्तन करने हैं। महीने का तीन हज़ार? चार हज़ार से कम नहीं। ' +
      '3500 पर बात पक्की। महीने में चार छुट्टी। पाँच सौ एडवांस दूँगी। तनख्वाह हर महीने की 7 तारीख को। लंबे समय का काम है।',
    expected: {
      worker_name: 'कौशल्या',
      employer_name: 'श्रीमती वर्मा',
      trade: 'सफ़ाई',
      rate_amount: 3500,
      rate_unit: 'per_month',
      duration: 'लगातार (महीने-दर-महीने)',
      perks: ['4 छुट्टी / महीना', 'एडवांस ₹500'],
      settlement_day: 'हर महीने की 7 तारीख',
    },
    tags: ['haggle', 'advance', 'words-number', 'digits'],
  },
  {
    id: 'y20',
    language: 'hindi',
    transcript:
      'भैया मैं कालू, चौकीदारी करूँगा। महीने का आठ हज़ार, नहीं नहीं नौ हज़ार। देखो, अग्रवाल मेरा नाम है, आठ हज़ार से ज़्यादा नहीं। ' +
      'ठीक है आठ हज़ार पक्का। रहने की जगह नहीं मिलेगी। रविवार छुट्टी रहेगी। तनख्वाह महीने के आख़िर में। पक्की नौकरी है।',
    expected: {
      worker_name: 'कालू',
      employer_name: 'अग्रवाल',
      trade: 'चौकीदारी',
      rate_amount: 8000,
      rate_unit: 'per_month',
      duration: 'लगातार (महीने-दर-महीने)',
      perks: ['रविवार छुट्टी'],
      settlement_day: 'महीने के आख़िर में',
    },
    tags: ['haggle', 'words-number', 'negated-perk'],
  },
  {
    id: 'y21',
    language: 'hindi',
    transcript:
      'मैं अनवर, गाड़ी चलाता हूँ। साहब मैं कपूर, बच्चों को स्कूल छोड़ना है। महीने का दस हज़ार। नौ हज़ार दूँगा। साढ़े नौ हज़ार ठीक। ' +
      'ओवरटाइम अलग से देंगे। आने-जाने का किराया भी। तनख्वाह महीने के आख़िर में। नौकरी पक्की है।',
    expected: {
      worker_name: 'अनवर',
      employer_name: 'कपूर',
      trade: 'गाड़ी चलाना (ड्राइवर)',
      rate_amount: 9500,
      rate_unit: 'per_month',
      duration: 'लगातार (महीने-दर-महीने)',
      perks: ['ओवरटाइम अलग से', 'आने-जाने का किराया'],
      settlement_day: 'महीने के आख़िर में',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'y22',
    language: 'hindi',
    transcript:
      'वो भाटिया साहब का मकान यही है ना? हाँ, मैं भाटिया बोल रहा हूँ। मैं दिनेश, राजमिस्त्री हूँ। दीवार की चिनाई करनी है, चार दिन। ' +
      'रोज़ के 1100। हज़ार दूँगा। ठीक है 1000 रोज़। खाना मिलेगा। हिसाब रोज़ शाम को।',
    expected: {
      worker_name: 'दिनेश',
      employer_name: 'भाटिया',
      trade: 'चिनाई (राजमिस्त्री)',
      rate_amount: 1000,
      rate_unit: 'per_day',
      duration: '4 दिन',
      perks: ['खाना मिलेगा'],
      settlement_day: 'रोज़ शाम',
    },
    tags: ['haggle', 'digits', 'words-number'],
  },
  {
    id: 'y23',
    language: 'hindi',
    transcript:
      'मैं मिसेज़ डिसूज़ा बोल रही हूँ। माँ की देखभाल के लिए एक आदमी चाहिए, रात-दिन रहना होगा। महीना बारह हज़ार? दस हज़ार से ज़्यादा नहीं। ' +
      'ग्यारह हज़ार फाइनल। रहने की जगह और खाना मिलेगा। पैसा हर महीने की 1 तारीख़ को। यह पक्की नौकरी है।',
    expected: {
      worker_name: null,
      employer_name: 'मिसेज़ डिसूज़ा',
      trade: 'देखभाल',
      rate_amount: 11000,
      rate_unit: 'per_month',
      duration: 'लगातार (महीने-दर-महीने)',
      perks: ['रहने की जगह', 'खाना मिलेगा'],
      settlement_day: 'हर महीने की 1 तारीख',
    },
    tags: ['haggle', 'words-number', 'digits'],
  },
  {
    id: 'y24',
    language: 'hindi',
    transcript:
      'लोग मुझे बाबू कहते हैं, बढ़ई हूँ। मेरा नाम पटेल है, दरवाज़े और खिड़कियाँ बनवानी हैं, दस दिन लगेंगे। पूरे काम का तीस हज़ार। ' +
      'पच्चीस हज़ार दूँगा। सत्ताईस हज़ार पक्का। पाँच हज़ार एडवांस। बाकी हिसाब शनिवार को।',
    expected: {
      worker_name: 'बाबू',
      employer_name: 'पटेल',
      trade: 'बढ़ईगिरी (कारपेंटरी)',
      rate_amount: 27000,
      rate_unit: 'fixed_job',
      duration: '10 दिन',
      perks: ['एडवांस ₹5,000'],
      settlement_day: 'शनिवार',
    },
    tags: ['haggle', 'advance', 'words-number'],
  },
  {
    id: 'y25',
    language: 'hindi',
    transcript:
      'मैं माली हूँ, नाम राजू है। मैडम मैं मेहरा, बाग की कटाई-छँटाई करवानी है, तीन दिन। रोज़ का 500। 400 दूँगी। 450 रोज़ ठीक है। ' +
      'खाना नहीं दूँगी, चाय पिला दूँगी। पैसे रोज़ शाम को।',
    expected: {
      worker_name: 'राजू',
      employer_name: 'मेहरा',
      trade: 'बाग़वानी (माली)',
      rate_amount: 450,
      rate_unit: 'per_day',
      duration: '3 दिन',
      perks: ['चाय-नाश्ता'],
      settlement_day: 'रोज़ शाम',
    },
    tags: ['haggle', 'digits', 'negated-perk'],
  },
  {
    id: 'y26',
    language: 'hindi',
    transcript:
      'अरोड़ा मैडम नमस्ते, सब मुझे रुबीना बुलाते हैं, सिलाई का काम आता है। हाँ रुबीना, सिलाई सेंटर पर चाहिए। महीना पाँच हज़ार से शुरू। ' +
      'छह हज़ार लूँगी। साढ़े पाँच हज़ार। ठीक है 5500 महीना। महीने में दो छुट्टी। तनख्वाह हर महीने की 10 तारीख को। काम लगातार रहेगा।',
    expected: {
      worker_name: 'रुबीना',
      employer_name: 'अरोड़ा',
      trade: 'सिलाई (दर्ज़ी)',
      rate_amount: 5500,
      rate_unit: 'per_month',
      duration: 'लगातार (महीने-दर-महीने)',
      perks: ['2 छुट्टी / महीना'],
      settlement_day: 'हर महीने की 10 तारीख',
    },
    tags: ['haggle', 'words-number', 'digits', 'address-names'],
  },
  {
    id: 'y27',
    language: 'hindi',
    transcript:
      'पंखा और दो स्विच बदलने हैं, बिजली का काम है। एक दिन का काम है। पूरे काम का 800। 600 में हो जाएगा? 700 फाइनल। ठीक है। ' +
      'सामान मैं ला दूँगा। पैसे काम होने पर।',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'बिजली का काम',
      rate_amount: 700,
      rate_unit: 'fixed_job',
      duration: '1 दिन',
      perks: ['सामान मालिक देगा'],
      settlement_day: 'काम पूरा होने पर',
    },
    tags: ['no-names', 'haggle', 'digits'],
  },
  {
    id: 'y28',
    language: 'hindi',
    transcript:
      'मैं रामू, खेत में मज़दूरी करता हूँ। मैं चौधरी। बारह दिन का काम है। रोज़ का 500। 450 मिलेगा। चार सौ अस्सी पक्का। ' +
      'दोपहर का खाना मिलेगा। हिसाब हर हफ़्ते।',
    expected: {
      worker_name: 'रामू',
      employer_name: 'चौधरी',
      trade: 'मज़दूरी',
      rate_amount: 480,
      rate_unit: 'per_day',
      duration: '12 दिन',
      perks: ['खाना मिलेगा'],
      settlement_day: 'हर हफ़्ते',
    },
    tags: ['haggle', 'words-number', 'digits'],
  },

  // ---------------------------------------------------------------- English
  {
    id: 'y29',
    language: 'english',
    transcript:
      "Good evening, Meena here, I do house cleaning. Hi Meena, I'm Mrs. Kapadia. Two floors, every morning. What do you want monthly? " +
      "5500. I can do 4500. Let's say 5000. Fine, 5000 a month. You get two days off per month. I pay on the 5th of every month. It's a long term job.",
    expected: {
      worker_name: 'Meena',
      employer_name: 'Mrs. Kapadia',
      trade: 'Cleaning',
      rate_amount: 5000,
      rate_unit: 'per_month',
      duration: 'Ongoing (month-to-month)',
      perks: ['2 days off / month'],
      settlement_day: '5th of every month',
    },
    tags: ['haggle', 'digits', 'words-number'],
  },
  {
    id: 'y30',
    language: 'english',
    transcript:
      'Hello, am I speaking to Joseph? Yes sir, I am the plumber. Joseph, I need the bathroom tap and shower fixed. What will it cost? ' +
      'Fifteen hundred for the whole job. Too much, 1000. Twelve hundred final. Okay, 1200. Payment after the work is done.',
    expected: {
      worker_name: 'Joseph',
      employer_name: null,
      trade: 'Plumbing',
      rate_amount: 1200,
      rate_unit: 'fixed_job',
      duration: null,
      perks: [],
      settlement_day: 'On job completion',
    },
    tags: ['haggle', 'words-number', 'digits'],
  },
  {
    id: 'y31',
    language: 'english',
    transcript:
      "Sir, this is Ashok, I drive for a living. Ashok, I'm Dr. Bhatt, I need a driver for my clinic hours. Monthly salary? 14000. " +
      "I'll pay 12000. Make it 13000. Done, 13000 a month. You get Sunday off. Salary at the end of the month. It's a permanent position.",
    expected: {
      worker_name: 'Ashok',
      employer_name: 'Dr. Bhatt',
      trade: 'Driving',
      rate_amount: 13000,
      rate_unit: 'per_month',
      duration: 'Ongoing (month-to-month)',
      perks: ['Sunday off'],
      settlement_day: 'End of the month',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'y32',
    language: 'english',
    transcript:
      "Mason here, wall repair? Ok so you are Manoj and I am Verma, correct? Correct. Five days of work. What is your daily rate? " +
      "900 per day. I'll give 800. 850 and I'm in. Fine. Lunch is provided, and here is 1000 advance. I pay every Saturday.",
    expected: {
      worker_name: 'Manoj',
      employer_name: 'Verma',
      trade: 'Masonry',
      rate_amount: 850,
      rate_unit: 'per_day',
      duration: '5 days',
      perks: ['Meals included', 'Advance ₹1,000'],
      settlement_day: 'Saturday',
    },
    tags: ['haggle', 'advance', 'digits'],
  },
  {
    id: 'y33',
    language: 'english',
    transcript:
      "This is Mrs. Pillai. I need someone to look after my mother, day shift only. Monthly nine thousand. Eight thousand is my limit. " +
      "Eight and a half then. Agreed, 8500. I won't provide accommodation, you come daily. Sunday off. Paid at the end of the month. It's a regular job.",
    expected: {
      worker_name: null,
      employer_name: 'Mrs. Pillai',
      trade: 'Caregiving',
      rate_amount: 8500,
      rate_unit: 'per_month',
      duration: 'Ongoing (month-to-month)',
      perks: ['Sunday off'],
      settlement_day: 'End of the month',
    },
    tags: ['haggle', 'words-number', 'negated-perk', 'digits'],
  },
  {
    id: 'y34',
    language: 'english',
    transcript:
      "Names Tariq, carpenter, fifteen years of experience. Good, I'm Gill. I want kitchen cabinets built, it will take twelve days. " +
      "Whole job 40000? I'll pay 30000. 35000 final. Okay. I'll give 10000 advance today and the balance on completion.",
    expected: {
      worker_name: 'Tariq',
      employer_name: 'Gill',
      trade: 'Carpentry',
      rate_amount: 35000,
      rate_unit: 'fixed_job',
      duration: '12 days',
      perks: ['Advance ₹10,000'],
      settlement_day: 'On job completion',
    },
    tags: ['haggle', 'advance', 'digits', 'distractor-number', 'words-number'],
  },
  {
    id: 'y35',
    language: 'english',
    transcript:
      'need someone to trim the hedges and mow the lawn, two days. what is your daily? six hundred. i can do 500. fine 550 a day. ' +
      'tea and snacks provided. paid every evening.',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Gardening',
      rate_amount: 550,
      rate_unit: 'per_day',
      duration: '2 days',
      perks: ['Tea & breakfast'],
      settlement_day: 'Every evening (daily)',
    },
    tags: ['no-names', 'lowercase', 'haggle', 'words-number', 'digits'],
  },
  {
    id: 'y36',
    language: 'english',
    transcript:
      "Good morning Gupta sir, I'm Bablu, I do labour work. Bablu, I need a godown unloaded, three days. 700 per day? " +
      "I'll pay 600. 650 final. Done. Lunch included. I pay each evening.",
    expected: {
      worker_name: 'Bablu',
      employer_name: 'Gupta',
      trade: 'General labour',
      rate_amount: 650,
      rate_unit: 'per_day',
      duration: '3 days',
      perks: ['Meals included'],
      settlement_day: 'Every evening (daily)',
    },
    tags: ['haggle', 'digits', 'address-names'],
  },
  {
    id: 'y37',
    language: 'english',
    transcript:
      'hi this is nasreen i am a tailor i stitch from home. hello nasreen i am mrs iqbal i need blouses and kurtas stitched. ' +
      'monthly seven thousand. i can pay six thousand. six and a half then. ok 6500 a month. bonus at diwali. paid on the 1st of every month. regular job.',
    expected: {
      worker_name: 'Nasreen',
      employer_name: 'Mrs Iqbal',
      trade: 'Tailoring',
      rate_amount: 6500,
      rate_unit: 'per_month',
      duration: 'Ongoing (month-to-month)',
      perks: ['Bonus'],
      settlement_day: '1st of every month',
    },
    tags: ['lowercase', 'haggle', 'words-number', 'digits'],
  },
  {
    id: 'y38',
    language: 'english',
    transcript:
      "Vikas, electrician. I'm Mr. Rao, I need two rooms rewired, two days. Eight thousand for everything. I'll pay 6000. " +
      "Make it 7000. Sorry, I meant 7500. Okay 7500 for the job. I'll bring the wire and switches myself. Payment when the work is finished.",
    expected: {
      worker_name: 'Vikas',
      employer_name: 'Mr. Rao',
      trade: 'Electrical work',
      rate_amount: 7500,
      rate_unit: 'fixed_job',
      duration: '2 days',
      perks: [],
      settlement_day: 'On job completion',
    },
    tags: ['haggle', 'words-number', 'digits'],
  },
  {
    id: 'y39',
    language: 'english',
    transcript:
      'They call me Hussain around here, night security. Mehta is the name, boss. Eleven thousand a month? Ten thousand. ' +
      "Ten and a half. Fine, 10500. There's a room for you, and overtime is paid extra. Salary at the end of the month. This is a permanent job.",
    expected: {
      worker_name: 'Hussain',
      employer_name: 'Mehta',
      trade: 'Security guard',
      rate_amount: 10500,
      rate_unit: 'per_month',
      duration: 'Ongoing (month-to-month)',
      perks: ['Accommodation', 'Overtime paid extra'],
      settlement_day: 'End of the month',
    },
    tags: ['haggle', 'words-number', 'digits'],
  },
  {
    id: 'y40',
    language: 'english',
    transcript:
      "Kamal is the name, I cook for events. Mrs. Sinha here, it's my daughter's engagement, three days. Rate per day? 3000. " +
      "Two thousand. Two and a half thousand a day. Agreed, 2500. Travel allowance and meals are included. I'll pay every evening.",
    expected: {
      worker_name: 'Kamal',
      employer_name: 'Mrs. Sinha',
      trade: 'Cooking',
      rate_amount: 2500,
      rate_unit: 'per_day',
      duration: '3 days',
      perks: ['Travel allowance', 'Meals included'],
      settlement_day: 'Every evening (daily)',
    },
    tags: ['haggle', 'words-number', 'digits'],
  },
]
