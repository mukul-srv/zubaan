import type { EvalItem } from './corpus'

/**
 * HOLDOUT 3: a fresh set of 40 hiring conversations, written blind: without reading the parser, its rules, its
 * tests or the earlier sets' transcripts. Use it to measure parser fixes on conversations nobody tuned them to.
 *
 * Every expectation was written by hand as a careful human would fill the agreement in. Never edit an expectation
 * to match parser output; only a pure format slip (canonical label spelling for the same meaning) may be corrected.
 * Same conventions as corpus.holdout.ts: canonical dictionary labels, trade null when the trade has no dictionary
 * entry, duration null unless a length of work (or "regular / permanent" for monthly jobs) was said, perks include
 * advance and leave, negated perks are absent, Devanagari names stay in Devanagari. Names spoken only as an address
 * ("Sunita didi", "Sharma ji") are labelled with the bare name.
 *
 * Do not tune the parser against these conversations. If a fix is made by reading a holdout failure, move that
 * item to corpus.tuned.ts and write a fresh replacement here.
 */
export const HOLDOUT: readonly EvalItem[] = [
  // ---------------------------------------------------------------- Hinglish (romanised, speech-to-text style)
  {
    id: 'z01',
    language: 'hinglish',
    transcript:
      'namaste main rakesh gupta bol raha hoon mere dukaan ki putai karni hai paanch din ka kaam hai ji mera naam bablu hai painter hoon ' +
      'kitna loge roz ka bol diye na nau sau nahi nahi saat sau se zyada nahi dunga theek hai sahab ath sau final ath sau roz chalo ok ' +
      'chai paani mil jayega shanivar ko hisab kar denge',
    expected: {
      worker_name: 'Bablu',
      employer_name: 'Rakesh Gupta',
      trade: 'Painting (Putai)',
      rate_amount: 800,
      rate_unit: 'per_day',
      duration: '5 din',
      perks: ['Chai-nashta'],
      settlement_day: 'Shanivar',
    },
    tags: ['haggle', 'words-number', 'lowercase'],
  },
  {
    id: 'z02',
    language: 'hinglish',
    transcript:
      'Sir main Deepak, driver hoon. Haan Deepak, gaadi chalani hai, roz subah aath se shaam chhe tak. Mahine ka kitna? Barah hazaar. ' +
      'Das hazaar doonga. Gyarah hazaar? Theek hai gyarah hazaar mahina. Paanch hazaar advance abhi de dunga. Mahine mein do chhutti. ' +
      'Pagaar ek tareekh ko. Lambe time ka kaam hai.',
    expected: {
      worker_name: 'Deepak',
      employer_name: null,
      trade: 'Gaadi chalana (Driver)',
      rate_amount: 11000,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['Advance ₹5,000', '2 chhutti / mahina'],
      settlement_day: 'Har mahine ki 1 tareekh',
    },
    tags: ['haggle', 'advance', 'distractor-number', 'words-number'],
  },
  {
    id: 'z03',
    language: 'hinglish',
    transcript:
      'main verma hoon chhat par safai karwani hai pure ghar ki safai ek baar kamla bai kar dogi haan saab kitna dunge ' +
      'pure kaam ka pandrah sau do hazaar lagega saab atthara sau chalo atthara sau poore kaam ka kaam khatam hote hi paisa',
    expected: {
      worker_name: 'Kamla',
      employer_name: 'Verma',
      trade: 'Safai (Cleaning)',
      rate_amount: 1800,
      rate_unit: 'fixed_job',
      duration: null,
      perks: [],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'lowercase', 'words-number', 'address-names'],
  },
  {
    id: 'z04',
    language: 'hinglish',
    transcript:
      'Haan bhai, main Salim, AC repair ka kaam karta hoon. Do AC ki servicing karni hai, ek AC ka 600 lagega. Dono ka? Dono ka 1200. ' +
      'Gas alag se lagegi. 1000 mein kar do. Theek hai 1000 poora kaam. Kaam ho jaye tab paisa.',
    expected: {
      worker_name: 'Salim',
      employer_name: null,
      trade: null,
      rate_amount: 1000,
      rate_unit: 'fixed_job',
      duration: null,
      perks: [],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'unknown-trade', 'digits'],
  },
  {
    id: 'z05',
    language: 'hinglish',
    transcript:
      'Main Mrs. Kapoor, ghar ka khana banane ke liye bai chahiye. Subah shaam dono time. Ji kar dungi, mahine ka? Chhe hazaar. ' +
      'Paanch hazaar doongi. Paanch hazaar paanch sau? Chalo paanch hazaar paanch sau. Rehne ki jagah nahi milegi. Ravivar ki chhutti. ' +
      'Paisa mahine ki paanch tareekh ko. Permanent rakhungi.',
    expected: {
      worker_name: null,
      employer_name: 'Mrs. Kapoor',
      trade: 'Khana Banana (Cook)',
      rate_amount: 5500,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['Ravivar chhutti'],
      settlement_day: 'Har mahine ki 5 tareekh',
    },
    tags: ['haggle', 'negated-perk', 'words-number'],
  },
  {
    id: 'z06',
    language: 'hinglish',
    transcript:
      'Namaste mali ji, bagiche ki chhatai karni hai, teen din... nahi nahi chaar din lagenge. Main Raju hoon sahab. Roz ka kitna? ' +
      'Saat sau. Bahut hai. Paanch sau doonga. Chhe sau? Chalo chhe sau roz. Roz shaam ko hisaab.',
    expected: {
      worker_name: 'Raju',
      employer_name: null,
      trade: 'Bagvani (Mali)',
      rate_amount: 600,
      rate_unit: 'per_day',
      duration: '4 din',
      perks: [],
      settlement_day: 'Roz shaam (rozana)',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'z07',
    language: 'hinglish',
    transcript:
      'main bol raha hoon sunil society ka secretary hamein raat ka chaukidar chahiye ji main mohan hoon raat ke aath se subah aath tak ' +
      'tankhwah kitni dus hazaar nau hazaar milega dus hazaar se kam nahi sahab chalo dus hazaar mahine ke aakhir mein ' +
      'overtime alag se milega pakki naukri hai',
    expected: {
      worker_name: 'Mohan',
      employer_name: 'Sunil',
      trade: 'Chaukidari (Guard)',
      rate_amount: 10000,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['Overtime alag se'],
      settlement_day: 'Mahine ke aakhir mein',
    },
    tags: ['haggle', 'lowercase', 'words-number'],
  },
  {
    id: 'z08',
    language: 'hinglish',
    transcript:
      'Gupta madam, shaadi ke teen lehenge ki fitting karni hai. Main Rukhsana. Teen lehenge ka kitna? Ek ka 1500. Teen ke 4500. ' +
      'Thoda kam kijiye. Chalo poore kaam ke chaar hazaar. Kaam khatam hone par. Dhaga kapda saaman aap denge.',
    expected: {
      worker_name: 'Rukhsana',
      employer_name: 'Gupta',
      trade: 'Silai (Tailor)',
      rate_amount: 4000,
      rate_unit: 'fixed_job',
      duration: null,
      perks: ['Saamaan employer dega'],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'address-names', 'digits', 'words-number'],
  },
  {
    id: 'z09',
    language: 'hinglish',
    transcript:
      'Thekedar bol raha hoon Yadav, deewar banwani hai, chinai ka kaam, das din lagenge. Main Ramesh hoon, mistri. Roz ka kitna? ' +
      'Hazaar. Nau sau doonga. Nau sau pachaas? Chalo 950 roz. Paanch sau advance abhi. Hisaab har hafte.',
    expected: {
      worker_name: 'Ramesh',
      employer_name: 'Yadav',
      trade: 'Chinai (Mason)',
      rate_amount: 950,
      rate_unit: 'per_day',
      duration: '10 din',
      perks: ['Advance ₹500'],
      settlement_day: 'Har hafte',
    },
    tags: ['haggle', 'advance', 'words-number', 'digits'],
  },
  {
    id: 'z10',
    language: 'hinglish',
    transcript:
      'Main Joshi, factory mein electrician chahiye, teen shift chalti hain. Naam kya hai? Faizan. Mahine ka pandrah hazaar. Barah doonga. ' +
      'Chaudah hazaar? Theek chaudah hazaar. Do chhutti mahine mein. Khana canteen mein milega. Salary pandrah tareekh ko. ' +
      'Permanent job hai.',
    expected: {
      worker_name: 'Faizan',
      employer_name: 'Joshi',
      trade: 'Bijli ka kaam (Electrician)',
      rate_amount: 14000,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['2 chhutti / mahina', 'Khana milega'],
      settlement_day: 'Har mahine ki 15 tareekh',
    },
    tags: ['haggle', 'words-number', 'distractor-number'],
  },
  {
    id: 'z11',
    language: 'hinglish',
    transcript:
      'hello sir weldar ka kaam hai kya haan gate banana hai grill wala main anwar kitna lagega gate ka paanch hazaar teen hazaar mein karo ' +
      'char hazaar chalo char hazaar pura gate kaam poora hone pe',
    expected: {
      worker_name: 'Anwar',
      employer_name: null,
      trade: null,
      rate_amount: 4000,
      rate_unit: 'fixed_job',
      duration: null,
      perks: [],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'lowercase', 'unknown-trade', 'words-number'],
  },
  {
    id: 'z12',
    language: 'hinglish',
    transcript:
      'Bhai kal se mazdoori ka kaam hai, godown mein maal utaarna hai, aath din. Kitna dunge? Roz ka chhe sau. Saade chhe sau do. ' +
      'Chalo 650. Rehne ko jagah milegi, khana nahi denge. Paisa har Somvar.',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Mazdoori (Labour)',
      rate_amount: 650,
      rate_unit: 'per_day',
      duration: '8 din',
      perks: ['Rehne ki jagah'],
      settlement_day: 'Somvar',
    },
    tags: ['no-names', 'negated-perk', 'haggle', 'words-number'],
  },
  {
    id: 'z13',
    language: 'hinglish',
    transcript:
      'Namaste, main Harpreet, mere ghar ke darwaaze ka kaam karwana hai. Haan sahab main badhai hoon, naam Lakhan. ' +
      'Teen darwaze ki frame badalni hai, do din ya teen din lagenge, nahi nahi teen din pakke. Roz ka kitna? Do hazaar. ' +
      'Ye to bahut zyada hai. Fifteen hundred doonga. Atharah sau? Chalo sixteen hundred roz. Lakdi aap laoge? Lakdi main laaunga. ' +
      'Chai nashta milega. Paisa Ravivar.',
    expected: {
      worker_name: 'Lakhan',
      employer_name: 'Harpreet',
      trade: 'Carpentry (Badhai)',
      rate_amount: 1600,
      rate_unit: 'per_day',
      duration: '3 din',
      perks: ['Saamaan employer dega', 'Chai-nashta'],
      settlement_day: 'Ravivar',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'z14',
    language: 'hinglish',
    transcript:
      'Savita didi, meri maa ki dekhbhal karni hai, raat din yahin rehna padega. Ji kar lungi. Mahine ka kitna loge? Nau hazaar. ' +
      'Theek hai nau hazaar. Mahine mein chaar din chhutti. Teen hazaar advance abhi, baaki ek tareekh ko har mahine. ' +
      'Lambe time ke liye chahiye.',
    expected: {
      worker_name: 'Savita',
      employer_name: null,
      trade: 'Dekhbhal (Caretaker)',
      rate_amount: 9000,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['Rehne ki jagah', '4 chhutti / mahina', 'Advance ₹3,000'],
      settlement_day: 'Har mahine ki 1 tareekh',
    },
    tags: ['address-names', 'advance', 'words-number'],
  },
  {
    id: 'z15',
    language: 'hinglish',
    transcript:
      'sanjay saab namaste main bhola painter do kamre ki putai 12 by 14 ke pure kaam ka kitna paanch hazaar itna nahi teen hazaar ' +
      'chalo saadhe teen hazaar do din lagenge paint aap laoge hisaab kaam khatam hone par',
    expected: {
      worker_name: 'Bhola',
      employer_name: 'Sanjay',
      trade: 'Painting (Putai)',
      rate_amount: 3500,
      rate_unit: 'fixed_job',
      duration: '2 din',
      perks: ['Saamaan employer dega'],
      settlement_day: 'Kaam khatam hone par',
    },
    tags: ['haggle', 'lowercase', 'distractor-number', 'address-names'],
  },
  {
    id: 'z16',
    language: 'hinglish',
    transcript:
      'Nair madam, main Poonam, ghar mein jhaadu pocha karti hoon. Ji aap hafte mein chhe din aana. Mahine ka? 3500. 4000 lungi. ' +
      'Theek hai 3800 mahina. Ravivar ko chhutti. Paisa har mahine ki 7 tareekh ko. Kaam lagatar hai.',
    expected: {
      worker_name: 'Poonam',
      employer_name: 'Nair',
      trade: 'Safai (Cleaning)',
      rate_amount: 3800,
      rate_unit: 'per_month',
      duration: 'Lagatar (mahina-dar-mahina)',
      perks: ['Ravivar chhutti'],
      settlement_day: 'Har mahine ki 7 tareekh',
    },
    tags: ['haggle', 'digits', 'address-names'],
  },

  // ---------------------------------------------------------------- Hindi (Devanagari)
  {
    id: 'z17',
    language: 'hindi',
    transcript:
      'नमस्ते भैया, मेरा नाम इमरान है। मुझे बाहर की दीवारों की पुताई करवानी है। हाँ साहब, मैं पेंटर हूँ, नाम है लल्लन। ' +
      'कितने दिन? सात दिन लगेंगे। रोज़ का कितना लोगे? हज़ार रुपये। बहुत ज़्यादा, छह सौ दूँगा। साढ़े आठ सौ। चलो सात सौ रोज़। ' +
      'चाय नाश्ता मिलेगा। हिसाब हर शनिवार।',
    expected: {
      worker_name: 'लल्लन',
      employer_name: 'इमरान',
      trade: 'पुताई (पेंटिंग)',
      rate_amount: 700,
      rate_unit: 'per_day',
      duration: '7 दिन',
      perks: ['चाय-नाश्ता'],
      settlement_day: 'शनिवार',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'z18',
    language: 'hindi',
    transcript:
      'मैं सुनीता बोल रही हूँ घर के लिए खाना बनाने वाली चाहिए जी मैं कर लूँगी कितना दोगी महीने का सात हज़ार छह हज़ार दूँगी ' +
      'साढ़े छह हज़ार दीजिए चलो साढ़े छह हज़ार एक हज़ार एडवांस भी दूँगी पक्की नौकरी है तनख्वाह महीने की दो तारीख को',
    expected: {
      worker_name: null,
      employer_name: 'सुनीता',
      trade: 'खाना बनाना (रसोइया)',
      rate_amount: 6500,
      rate_unit: 'per_month',
      duration: 'लगातार (महीने-दर-महीने)',
      perks: ['एडवांस ₹1,000'],
      settlement_day: 'हर महीने की 2 तारीख',
    },
    tags: ['haggle', 'advance', 'words-number'],
  },
  {
    id: 'z19',
    language: 'hindi',
    transcript:
      'शर्मा जी नमस्ते, मैं रामू, गाड़ी चलाता हूँ। रामू, मुझे दिल्ली से जयपुर एक दिन जाना है, गाड़ी मेरी है। पूरी यात्रा का कितना लोगे? ' +
      'दो हज़ार। पंद्रह सौ दूँगा। अठारह सौ। ठीक है अठारह सौ। रास्ते में खाना मैं खिला दूँगा। वापसी पर पैसे।',
    expected: {
      worker_name: 'रामू',
      employer_name: 'शर्मा',
      trade: 'गाड़ी चलाना (ड्राइवर)',
      rate_amount: 1800,
      rate_unit: 'fixed_job',
      duration: '1 दिन',
      perks: ['खाना मिलेगा'],
      settlement_day: 'काम पूरा होने पर',
    },
    tags: ['haggle', 'address-names', 'words-number'],
  },
  {
    id: 'z20',
    language: 'hindi',
    transcript:
      'मैं मिसेज़ बत्रा, हमें कपड़े प्रेस करवाने हैं हर रोज़। आपका नाम? जी, कमल। महीने का कितना लोगे? छह हज़ार। पाँच हज़ार दूँगी। ' +
      'साढ़े पाँच हज़ार। ठीक है साढ़े पाँच हज़ार। हमेशा का काम है। पैसे महीने के आख़िर में।',
    expected: {
      worker_name: 'कमल',
      employer_name: 'मिसेज़ बत्रा',
      trade: null,
      rate_amount: 5500,
      rate_unit: 'per_month',
      duration: 'लगातार (महीने-दर-महीने)',
      perks: [],
      settlement_day: 'महीने के आख़िर में',
    },
    tags: ['haggle', 'unknown-trade', 'words-number'],
  },
  {
    id: 'z21',
    language: 'hindi',
    transcript:
      'भैया, मैं देवेंद्र, माली का काम करता हूँ। जी देवेंद्र, लॉन की घास और पौधों की छँटाई, तीन दिन। रोज़ तीन सौ पचास दूँगा। ' +
      'चार सौ से कम नहीं। चलो चार सौ। रोज़ शाम को पैसे। खाना नहीं दूँगा।',
    expected: {
      worker_name: 'देवेंद्र',
      employer_name: null,
      trade: 'बाग़वानी (माली)',
      rate_amount: 400,
      rate_unit: 'per_day',
      duration: '3 दिन',
      perks: [],
      settlement_day: 'रोज़ शाम',
    },
    tags: ['haggle', 'negated-perk', 'words-number'],
  },
  {
    id: 'z22',
    language: 'hindi',
    transcript:
      'मैं राठौर, ऑफ़िस के लिए गार्ड चाहिए। जी साहब, मैं बलवीर। रात की ड्यूटी, महीने के कितने दोगे? ग्यारह हज़ार दूँगा। ' +
      'बारह हज़ार से कम नहीं। ठीक, बारह हज़ार। महीने में चार छुट्टी, रहने की जगह भी। तनख्वाह हर महीने की दस तारीख। नौकरी पक्की है।',
    expected: {
      worker_name: 'बलवीर',
      employer_name: 'राठौर',
      trade: 'चौकीदारी',
      rate_amount: 12000,
      rate_unit: 'per_month',
      duration: 'लगातार (महीने-दर-महीने)',
      perks: ['4 छुट्टी / महीना', 'रहने की जगह'],
      settlement_day: 'हर महीने की 10 तारीख',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'z23',
    language: 'hindi',
    transcript:
      'ठेकेदार बोल रहा हूँ, नाम गोविंद, दीवार चिनाई का काम है, पंद्रह दिन। राजमिस्त्री मिलेगा? हाँ मैं हूँ अकबर। रोज़ का नौ सौ। ' +
      'आठ सौ। नौ सौ से नीचे नहीं। चलो साढ़े आठ सौ। पाँच हज़ार एडवांस। हिसाब हर हफ़्ते।',
    expected: {
      worker_name: 'अकबर',
      employer_name: 'गोविंद',
      trade: 'चिनाई (राजमिस्त्री)',
      rate_amount: 850,
      rate_unit: 'per_day',
      duration: '15 दिन',
      perks: ['एडवांस ₹5,000'],
      settlement_day: 'हर हफ़्ते',
    },
    tags: ['haggle', 'advance', 'words-number'],
  },
  {
    id: 'z24',
    language: 'hindi',
    transcript:
      'हाँ जी बिजली वाला बोल रहा हूँ मैं संजू। पंखे और स्विच बदलने हैं, पाँच छह चीज़ें। पूरे काम का कितना? आठ सौ। ' +
      'हज़ार दीजिए। नौ सौ। ठीक नौ सौ। काम पूरा होने पर पैसे।',
    expected: {
      worker_name: 'संजू',
      employer_name: null,
      trade: 'बिजली का काम',
      rate_amount: 900,
      rate_unit: 'fixed_job',
      duration: null,
      perks: [],
      settlement_day: 'काम पूरा होने पर',
    },
    tags: ['haggle', 'words-number', 'distractor-number'],
  },
  {
    id: 'z25',
    language: 'hindi',
    transcript:
      'मैं मिसेज़ डिसूज़ा बोल रही हूँ बुज़ुर्ग की देखभाल के लिए आदमी चाहिए मैं कर लूँगा नाम अशोक है कितना महीने का दस हज़ार ' +
      'आठ हज़ार नौ हज़ार दीजिए चलो नौ हज़ार रविवार की छुट्टी तीन हज़ार एडवांस महीने के आख़िर में पैसे लंबे समय का काम है',
    expected: {
      worker_name: 'अशोक',
      employer_name: 'मिसेज़ डिसूज़ा',
      trade: 'देखभाल',
      rate_amount: 9000,
      rate_unit: 'per_month',
      duration: 'लगातार (महीने-दर-महीने)',
      perks: ['रविवार छुट्टी', 'एडवांस ₹3,000'],
      settlement_day: 'महीने के आख़िर में',
    },
    tags: ['haggle', 'advance', 'words-number'],
  },
  {
    id: 'z26',
    language: 'hindi',
    transcript:
      'मैं गीता, मेरी दुकान पर कारीगर चाहिए, ब्लाउज़ सिलने हैं, दस दिन का ऑर्डर है। मैं सलमा, सिलाई आती है। रोज़ का कितना? ' +
      'चार सौ। तीन सौ दूँगी। साढ़े चार सौ। तीन सौ पचास। चलो चार सौ रोज़। चाय नाश्ता दूँगी। पैसे हर शनिवार।',
    expected: {
      worker_name: 'सलमा',
      employer_name: 'गीता',
      trade: 'सिलाई (दर्ज़ी)',
      rate_amount: 400,
      rate_unit: 'per_day',
      duration: '10 दिन',
      perks: ['चाय-नाश्ता'],
      settlement_day: 'शनिवार',
    },
    tags: ['haggle', 'words-number'],
  },
  {
    id: 'z27',
    language: 'hindi',
    transcript:
      'कल सुबह मज़दूर चाहिए, ट्रक से सामान उतारना है, एक दिन का काम। ढाई सौ दूँगा। तीन सौ से कम नहीं। ठीक, तीन सौ। ' +
      'खाना मिलेगा। काम होते ही पैसे।',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'मज़दूरी',
      rate_amount: 300,
      rate_unit: 'per_day',
      duration: '1 दिन',
      perks: ['खाना मिलेगा'],
      settlement_day: 'काम पूरा होने पर',
    },
    tags: ['no-names', 'haggle', 'words-number'],
  },
  {
    id: 'z28',
    language: 'hindi',
    transcript:
      'प्लंबर साहब, मैं विनोद, बाथरूम की टंकी और दो नल बदलने हैं। हाँ विनोद जी, मैं हूँ प्रकाश। एक दिन का काम है। ' +
      'पूरे काम का कितना? दो हज़ार। पंद्रह सौ दूँगा। सत्रह सौ। चलो सत्रह सौ। सामान मैं ला दूँगा। शुक्रवार को पैसे।',
    expected: {
      worker_name: 'प्रकाश',
      employer_name: 'विनोद',
      trade: 'प्लंबिंग (नल का काम)',
      rate_amount: 1700,
      rate_unit: 'fixed_job',
      duration: '1 दिन',
      perks: ['सामान मालिक देगा'],
      settlement_day: 'शुक्रवार',
    },
    tags: ['haggle', 'words-number', 'distractor-number'],
  },

  // ---------------------------------------------------------------- English
  {
    id: 'z29',
    language: 'english',
    transcript:
      "Hi, I'm Mr. Anand. I need a driver for the family car, mornings and evenings. I'm Joseph, I have 8 years of experience. " +
      'What salary? Fifteen thousand a month. I can do twelve. Fourteen? Thirteen thousand five hundred, last offer. Okay, 13,500. ' +
      'Four days off a month. Salary on the 1st of every month. It is a permanent job.',
    expected: {
      worker_name: 'Joseph',
      employer_name: 'Mr. Anand',
      trade: 'Driving',
      rate_amount: 13500,
      rate_unit: 'per_month',
      duration: 'Ongoing (month-to-month)',
      perks: ['4 days off / month'],
      settlement_day: '1st of every month',
    },
    tags: ['haggle', 'distractor-number', 'digits', 'words-number'],
  },
  {
    id: 'z30',
    language: 'english',
    transcript:
      'hello i am priya need someone for the garden three days a week no wait daily for five days i am raju i do gardening ' +
      'what rate five hundred a day four hundred ok four fifty done i will pay saturday and tea is on me',
    expected: {
      worker_name: 'Raju',
      employer_name: 'Priya',
      trade: 'Gardening',
      rate_amount: 450,
      rate_unit: 'per_day',
      duration: '5 days',
      perks: ['Tea & breakfast'],
      settlement_day: 'Saturday',
    },
    tags: ['haggle', 'lowercase', 'words-number'],
  },
  {
    id: 'z31',
    language: 'english',
    transcript:
      "Good evening, I run a warehouse, Khanna. Need a night watchman. I'm Ravi. Eleven thousand a month. I can give ten. " +
      'Eleven or nothing. Fine, 11,000, with overtime paid extra and accommodation in the staff room. Paid at the end of the month. ' +
      'Permanent.',
    expected: {
      worker_name: 'Ravi',
      employer_name: 'Khanna',
      trade: 'Security guard',
      rate_amount: 11000,
      rate_unit: 'per_month',
      duration: 'Ongoing (month-to-month)',
      perks: ['Overtime paid extra', 'Accommodation'],
      settlement_day: 'End of the month',
    },
    tags: ['haggle', 'words-number', 'digits'],
  },
  {
    id: 'z32',
    language: 'english',
    transcript:
      'Hello sir this is Abdul, I do masonry. You want the boundary wall repaired? Yes, about 20 feet. For the whole job I will charge ' +
      'twelve thousand. Too much, eight thousand. Ten thousand and you give the cement and bricks. Okay ten thousand. ' +
      'Two thousand advance today, rest when it is done. Should take about 6 days.',
    expected: {
      worker_name: 'Abdul',
      employer_name: null,
      trade: 'Masonry',
      rate_amount: 10000,
      rate_unit: 'fixed_job',
      duration: '6 days',
      perks: ['Materials by employer', 'Advance ₹2,000'],
      settlement_day: 'On job completion',
    },
    tags: ['haggle', 'advance', 'distractor-number', 'words-number'],
  },
  {
    id: 'z33',
    language: 'english',
    transcript:
      "I'm Mehta. My AC needs servicing and a gas refill. I'm Zubair, AC technician. 1500 for the service. 1200. " +
      '1300 and I bring the gas. Okay done 1300. Pay when finished.',
    expected: {
      worker_name: 'Zubair',
      employer_name: 'Mehta',
      trade: null,
      rate_amount: 1300,
      rate_unit: 'fixed_job',
      duration: null,
      perks: [],
      settlement_day: 'On job completion',
    },
    tags: ['haggle', 'unknown-trade', 'digits'],
  },
  {
    id: 'z34',
    language: 'english',
    transcript:
      "Nurse needed for my father, daytime. I'm Rekha. I'm Alice, I have done this before. Seven hundred a day? Six hundred. " +
      "Okay 650 per day for 10 days. Lunch will be given. I'll pay you every week.",
    expected: {
      worker_name: 'Alice',
      employer_name: 'Rekha',
      trade: 'Caregiving',
      rate_amount: 650,
      rate_unit: 'per_day',
      duration: '10 days',
      perks: ['Meals included'],
      settlement_day: 'Every week',
    },
    tags: ['haggle', 'digits', 'words-number'],
  },
  {
    id: 'z35',
    language: 'english',
    transcript:
      'Meena ji, can you cook for a party of thirty on Sunday? Yes sir. How much? Three thousand. Two thousand five hundred. ' +
      'Okay done, 2,500 for the day. Groceries will be bought by me. You will get paid once you are done.',
    expected: {
      worker_name: 'Meena',
      employer_name: null,
      trade: 'Cooking',
      rate_amount: 2500,
      rate_unit: 'fixed_job',
      duration: null,
      perks: ['Materials by employer'],
      settlement_day: 'On job completion',
    },
    tags: ['haggle', 'address-names', 'distractor-number', 'words-number'],
  },
  {
    id: 'z36',
    language: 'english',
    transcript:
      "Mr. Das here. Our bathroom pipes are leaking, we need a plumber for 3 days. Name is Kishan. Daily rate? Nine hundred. " +
      "I'll give six. Eight. Seven fifty. Seven fifty it is, but an advance of 500 today. Okay, and I'll pay on Friday.",
    expected: {
      worker_name: 'Kishan',
      employer_name: 'Mr. Das',
      trade: 'Plumbing',
      rate_amount: 750,
      rate_unit: 'per_day',
      duration: '3 days',
      perks: ['Advance ₹500'],
      settlement_day: 'Friday',
    },
    tags: ['haggle', 'advance', 'digits', 'words-number'],
  },
  {
    id: 'z37',
    language: 'english',
    transcript:
      "I'm Sheela, running a small workshop. Need an electrician who can handle machine wiring. Naveen here. Monthly twelve thousand. " +
      "I'll pay ten. Eleven thousand, and that is final. Alright eleven thousand a month. No accommodation, no meals, but two days off " +
      'a month and a bonus at Diwali. Salary on the 10th. It is a regular job.',
    expected: {
      worker_name: 'Naveen',
      employer_name: 'Sheela',
      trade: 'Electrical work',
      rate_amount: 11000,
      rate_unit: 'per_month',
      duration: 'Ongoing (month-to-month)',
      perks: ['2 days off / month', 'Bonus'],
      settlement_day: '10th of every month',
    },
    tags: ['haggle', 'negated-perk', 'words-number'],
  },
  {
    id: 'z38',
    language: 'english',
    transcript:
      'need a tailor to stitch 15 school uniforms. ok. how much. i pay for the whole lot not per piece. thirty five hundred for all. ' +
      'three thousand. thirty two hundred final. ok 3200. need it in 6 days. payment when you deliver',
    expected: {
      worker_name: null,
      employer_name: null,
      trade: 'Tailoring',
      rate_amount: 3200,
      rate_unit: 'fixed_job',
      duration: '6 days',
      perks: [],
      settlement_day: 'On job completion',
    },
    tags: ['haggle', 'lowercase', 'no-names', 'distractor-number', 'words-number'],
  },
  {
    id: 'z39',
    language: 'english',
    transcript:
      "I'm Ahmed, I own a small godown. Looking for a labourer for loading, 20 days of work this month. Prakash, I'll do it. " +
      '700 a day? 600 a day plus lunch. 650 and lunch. Done. I will settle every week.',
    expected: {
      worker_name: 'Prakash',
      employer_name: 'Ahmed',
      trade: 'General labour',
      rate_amount: 650,
      rate_unit: 'per_day',
      duration: '20 days',
      perks: ['Meals included'],
      settlement_day: 'Every week',
    },
    tags: ['haggle', 'digits'],
  },
  {
    id: 'z40',
    language: 'english',
    transcript:
      "yes hi this is sam i paint houses. oh good i'm mrs. rao, need two rooms and the hallway done. four days. no wait, five days. " +
      'how much a day. twelve hundred. i was thinking 800. 1000 and i supply paint. ok 1000 a day. you will pay on completion',
    expected: {
      worker_name: 'Sam',
      employer_name: 'Mrs. Rao',
      trade: 'Painting',
      rate_amount: 1000,
      rate_unit: 'per_day',
      duration: '5 days',
      perks: ['Materials by employer'],
      settlement_day: 'On job completion',
    },
    tags: ['haggle', 'lowercase', 'digits', 'words-number'],
  },
]
