import type { Language } from '../types/pact'
import { fillPlurals, localize, type Localized } from './languages'
import { LOCALES } from './locales'
import { LEDGER_T } from './uiLedger'

/**
 * Copy for the restructured flow. Hinglish, Hindi and English live here; the other Indian languages are in
 * ./locales (machine-translated, awaiting native-speaker review). Missing keys fall back to English.
 */
const T = {
  // Shell
  home: { hinglish: 'Home par jaayein', hindi: 'होम पर जाएँ', english: 'Go home' },
  settings: { hinglish: 'Settings', hindi: 'सेटिंग्स', english: 'Settings' },
  languageButton: { hinglish: 'Bhasha', hindi: 'भाषा', english: 'Language' },
  chooseLanguage: { hinglish: 'Bhasha chunein', hindi: 'भाषा चुनें', english: 'Choose language' },
  close: { hinglish: 'Band karein', hindi: 'बंद करें', english: 'Close' },
  back: { hinglish: 'Wapas', hindi: 'वापस', english: 'Back' },
  hear: { hinglish: 'Sunein', hindi: 'सुनें', english: 'Hear' },
  stepsLabel: { hinglish: 'Kadam', hindi: 'कदम', english: 'Steps' },
  step1: { hinglish: 'Bolo', hindi: 'बोलो', english: 'Speak' },
  step2: { hinglish: 'Jaancho', hindi: 'जाँचो', english: 'Check' },
  step3: { hinglish: 'Pakka', hindi: 'पक्का', english: 'Done' },
  stepOf: { hinglish: 'Kadam {n} / 3', hindi: 'कदम {n} / 3', english: 'Step {n} of 3' },
  privacyLocal: {
    hinglish: 'Baatcheet aur samjhaute sirf is phone par save hote hain.',
    hindi: 'बातचीत और समझौते सिर्फ़ इस फ़ोन पर सेव होते हैं।',
    english: 'Recordings and agreements are saved only on this phone.',
  },
  privacyCloud: {
    hinglish: 'Likhawat samajhne ke liye {p} ko bheji jaati hai. Recording phone par hi rehti hai.',
    hindi: 'लिखावट समझने के लिए {p} को भेजी जाती है। रिकॉर्डिंग फ़ोन पर ही रहती है।',
    english: 'The transcript is sent to {p} to understand it. Recordings stay on this phone.',
  },
  practiceBanner: {
    hinglish: 'Practice: yeh asli samjhauta nahi hai aur save nahi hoga.',
    hindi: 'अभ्यास: यह असली समझौता नहीं है और सेव नहीं होगा।',
    english: 'Practice: this is not a real agreement and will not be saved.',
  },

  // Home
  homeTitle: { hinglish: 'Naya samjhauta', hindi: 'नया समझौता', english: 'New agreement' },
  startTalking: { hinglish: 'Baat shuru karein', hindi: 'बात शुरू करें', english: 'Start talking' },
  homeHint: {
    hinglish: 'Phone beech mein rakhkar baat karein — ya baat pakki ho chuki ho to bas shartein ek baar bol dijiye.',
    hindi: 'फ़ोन बीच में रखकर बात करें — या बात पक्की हो चुकी हो तो बस शर्तें एक बार बोल दीजिए।',
    english: 'Talk with the phone between you — or, if you have already agreed, just say the terms once.',
  },
  retryMic: { hinglish: 'Mic dobara try karein', hindi: 'माइक दोबारा चालू करें', english: 'Try mic again' },
  resumeTitle: { hinglish: 'Adhoora samjhauta', hindi: 'अधूरा समझौता', english: 'Unfinished agreement' },
  resumeContinue: { hinglish: 'Jaari rakhein', hindi: 'जारी रखें', english: 'Continue' },
  discard: { hinglish: 'Mitaa dein', hindi: 'मिटा दें', english: 'Discard' },
  recent: { hinglish: 'Haal ke samjhaute', hindi: 'हाल के समझौते', english: 'Recent agreements' },
  allAgreements: { hinglish: 'Saare samjhaute ({n})', hindi: 'सारे समझौते ({n})', english: 'All agreements ({n})' },
  practice: { hinglish: 'Practice karein', hindi: 'अभ्यास करें', english: 'Try a practice run' },
  checkReceipt: { hinglish: 'Raseed jaanchein', hindi: 'रसीद जाँचें', english: 'Check a receipt' },
  amountHidden: { hinglish: '₹ chhupa hai', hindi: '₹ छुपा है', english: '₹ hidden' },
  noName: { hinglish: 'Naam nahi', hindi: 'नाम नहीं', english: 'No name' },

  // Discard confirmation
  discardTitle: { hinglish: 'Yeh samjhauta mitaa dein?', hindi: 'यह समझौता मिटा दें?', english: 'Discard this agreement?' },
  discardBody: {
    hinglish: 'Recording aur likhawat dono mit jaayenge. Wapas nahi aayenge.',
    hindi: 'रिकॉर्डिंग और लिखावट दोनों मिट जाएँगे। वापस नहीं आएँगे।',
    english: 'The recording and transcript will be deleted. This cannot be undone.',
  },
  discardYes: { hinglish: 'Haan, mitaa dein', hindi: 'हाँ, मिटा दें', english: 'Yes, discard' },
  discardNo: { hinglish: 'Nahi, rakhein', hindi: 'नहीं, रखें', english: 'No, keep it' },

  // Enrol (recording consent by voice)
  enrollTitle: { hinglish: 'Pehle naam aur haan', hindi: 'पहले नाम और हाँ', english: 'First, names and a yes' },
  enrollIntro: {
    hinglish: 'Zubaan yeh baat record karega taaki baad mein koi bhool ya jhagda na ho. Recording sirf isi phone par rahegi aur dono ko copy milegi. "Nahi" kehne par kuch record nahi hoga.',
    hindi: 'ज़ुबान यह बात रिकॉर्ड करेगा ताकि बाद में कोई भूल या झगड़ा न हो। रिकॉर्डिंग सिर्फ़ इसी फ़ोन पर रहेगी और दोनों को कॉपी मिलेगी। "नहीं" कहने पर कुछ रिकॉर्ड नहीं होगा।',
    english: 'Zubaan will record this so nothing is forgotten or disputed later. The recording stays on this phone only, and both of you get a copy. Say "no" and nothing is recorded.',
  },
  enrollOpener: {
    hinglish: 'Namaste. Main Zubaan hoon. Aap dono ki baat yaad rakhne ke liye yeh baat record karunga, sirf isi phone par, aur dono ko copy milegi.',
    hindi: 'नमस्ते। मैं ज़ुबान हूँ। आप दोनों की बात याद रखने के लिए यह बात रिकॉर्ड करूँगा, सिर्फ़ इसी फ़ोन पर, और दोनों को कॉपी मिलेगी।',
    english: 'Hello, I am Zubaan. I will record this so both of you can remember it, only on this phone, and both of you get a copy.',
  },
  enrollTurn: { hinglish: '{party} ki baari', hindi: '{party} की बारी', english: "{party}'s turn" },
  enrollSay: {
    hinglish: 'Boliye: "Main ___, haan theek hai."',
    hindi: 'बोलिए: "मैं ___, हाँ ठीक है।"',
    english: 'Say: "I am ___, yes, that\'s fine."',
  },
  enrollSpoken: {
    hinglish: '{party}, apna naam boliye, aur recording theek ho to haan kahiye.',
    hindi: '{party}, अपना नाम बोलिए, और रिकॉर्डिंग ठीक हो तो हाँ कहिए।',
    english: '{party}, please say your name, and say yes if recording is fine.',
  },
  enrollDone: { hinglish: '{party} ne haan kaha', hindi: '{party} ने हाँ कहा', english: '{party} said yes' },
  sameVoice: {
    hinglish: 'Dono awaazein ek jaisi lag rahi hain. Dono log alag-alag khud bolein.',
    hindi: 'दोनों आवाज़ें एक जैसी लग रही हैं। दोनों लोग अलग-अलग ख़ुद बोलें।',
    english: 'Both voices sound the same. Each person must speak for themselves.',
  },
  enrollRefused: {
    hinglish: '"Nahi" suna gaya. Bina anumati ke recording nahi hogi.',
    hindi: '"नहीं" सुना गया। बिना अनुमति के रिकॉर्डिंग नहीं होगी।',
    english: 'Heard "No". Nothing will be recorded without permission.',
  },
  keepAudio: { hinglish: 'Saboot ke liye poori awaaz bhi save karein', hindi: 'सबूत के लिए पूरी आवाज़ भी सेव करें', english: 'Also keep the full audio as proof' },
  tryAgain: { hinglish: 'Dobara boliye', hindi: 'दोबारा बोलिए', english: 'Say it again' },
  listeningForYou: { hinglish: 'Sun raha hai…', hindi: 'सुन रहा है…', english: 'Listening…' },
  heard: { hinglish: 'Suna', hindi: 'सुना', english: 'Heard' },
  voiceNoMatchCheck: {
    hinglish: 'Is phone par awaaz ki pehchaan nahi ho sakti; sirf bola gaya "Haan" record hoga.',
    hindi: 'इस फ़ोन पर आवाज़ की पहचान नहीं हो सकती; सिर्फ़ बोला गया "हाँ" रिकॉर्ड होगा।',
    english: 'Voice matching is not available on this phone; only the spoken "yes" is recorded.',
  },
  startRecording: { hinglish: 'Ab baat shuru karein', hindi: 'अब बात शुरू करें', english: 'Now start talking' },

  // Listening
  listeningTitle: { hinglish: 'Sun raha hai', hindi: 'सुन रहा है', english: 'Listening' },
  done: { hinglish: 'Ho gaya', hindi: 'हो गया', english: 'Done' },
  showWords: { hinglish: 'Poori likhawat dikhayein', hindi: 'पूरी लिखावट दिखाएँ', english: 'Show full transcript' },
  hideWords: { hinglish: 'Likhawat chhupayein', hindi: 'लिखावट छुपाएँ', english: 'Hide transcript' },
  noiseWarning: {
    hinglish: 'Bahut shor hai — phone paas laayein.',
    hindi: 'बहुत शोर है — फ़ोन पास लाएँ।',
    english: 'Too noisy — bring the phone closer.',
  },
  noSpeechBody: {
    hinglish: 'Koi aawaz nahi aayi. Phone paas laakar boliye.',
    hindi: 'कोई आवाज़ नहीं आई। फ़ोन पास लाकर बोलिए।',
    english: 'No speech was heard. Bring the phone closer and speak.',
  },

  // Understanding
  understandingTitle: { hinglish: 'Samajh raha hai', hindi: 'समझ रहा है', english: 'Understanding' },
  understandingNext: { hinglish: 'Shartein samajh kar padhkar sunaunga.', hindi: 'शर्तें समझकर पढ़कर सुनाऊँगा।', english: 'I will read the terms back to you next.' },
  understandFailed: { hinglish: 'Samajh nahi aaya', hindi: 'समझ नहीं आया', english: "Couldn't understand" },
  understandFailedBody: {
    hinglish: 'Baatcheet mein koi shart nahi mili. Dobara bolein ya khud bharein.',
    hindi: 'बातचीत में कोई शर्त नहीं मिली। दोबारा बोलें या ख़ुद भरें।',
    english: 'No terms were found in the conversation. Speak again or fill them in yourself.',
  },
  speakAgain: { hinglish: 'Dobara bolein', hindi: 'दोबारा बोलें', english: 'Speak again' },
  fillMyself: { hinglish: 'Khud bharein', hindi: 'ख़ुद भरें', english: 'Fill in myself' },
  byRules: {
    hinglish: 'Seedhe niyam se bhara — dhyan se suniye aur jaanchiye.',
    hindi: 'सीधे नियम से भरा — ध्यान से सुनिए और जाँचिए।',
    english: 'Filled by simple rules — listen and check carefully.',
  },

  // Check
  checkTitle: { hinglish: 'Shartein jaanchiye', hindi: 'शर्तें जाँचिए', english: 'Check the terms' },
  checkHint: {
    hinglish: 'Dono suniye. Kuch galat ho to badliye, phir aage badhiye.',
    hindi: 'दोनों सुनिए। कुछ ग़लत हो तो बदलिए, फिर आगे बढ़िए।',
    english: 'Both of you listen. Fix anything wrong, then continue.',
  },
  hearAgain: { hinglish: 'Phir se sunein', hindi: 'फिर से सुनें', english: 'Hear again' },
  hearSlow: { hinglish: 'Dheere sunein', hindi: 'धीरे सुनें', english: 'Hear slowly' },
  change: { hinglish: 'Badlein', hindi: 'बदलें', english: 'Change' },
  settlementLater: { hinglish: 'Paisa kab milega — baad mein tay karenge', hindi: 'पैसा कब मिलेगा — बाद में तय करेंगे', english: 'Payment day — decide later' },
  settlementLaterValue: { hinglish: 'Baad mein tay hoga', hindi: 'बाद में तय होगा', english: 'To be decided later' },
  noNameWarning: {
    hinglish: 'Naam nahi bola gaya. Naam ho to saboot mazboot hota hai.',
    hindi: 'नाम नहीं बोला गया। नाम हो तो सबूत मज़बूत होता है।',
    english: 'No name was said. Names make the proof stronger.',
  },
  allCorrect: { hinglish: 'Sab sahi hai — aage', hindi: 'सब सही है — आगे', english: 'All correct — continue' },
  whyLocked: { hinglish: 'Pehle baaki shartein bharein: {f}', hindi: 'पहले बाकी शर्तें भरें: {f}', english: 'Fill these first: {f}' },
  fullConversation: { hinglish: 'Poori baatcheet', hindi: 'पूरी बातचीत', english: 'Full conversation' },
  renewDiff: { hinglish: 'Pichhle samjhaute #{id} se badlav', hindi: 'पिछले समझौते #{id} से बदलाव', english: 'Changes from agreement #{id}' },
  save: { hinglish: 'Save karein', hindi: 'सेव करें', english: 'Save' },
  cancel: { hinglish: 'Radd karein', hindi: 'रद्द करें', english: 'Cancel' },
  invalidAmount: { hinglish: 'Sirf ankon mein rakam likhein, jaise 800', hindi: 'सिर्फ़ अंकों में रकम लिखें, जैसे 800', english: 'Enter the amount in numbers, e.g. 800' },
  required: { hinglish: 'Yeh bharna zaroori hai', hindi: 'यह भरना ज़रूरी है', english: 'This is required' },

  // Agree
  agreeTitle: { hinglish: 'Dono ki Haan', hindi: 'दोनों की हाँ', english: 'Both say yes' },
  agreeTurn: { hinglish: '{party} ki baari', hindi: '{party} की बारी', english: "{party}'s turn" },
  agreeSay: {
    hinglish: 'Apni awaaz mein boliye: "Haan, main sehmat hoon" — ya "Nahi".',
    hindi: 'अपनी आवाज़ में बोलिए: "हाँ, मैं सहमत हूँ" — या "नहीं"।',
    english: 'Say in your own voice: "Yes, I agree" — or "No".',
  },
  agreeSpoken: {
    hinglish: '{name}, kya aap in sharton se sehmat hain? Haan ya Nahi boliye.',
    hindi: '{name}, क्या आप इन शर्तों से सहमत हैं? हाँ या नहीं बोलिए।',
    english: '{name}, do you agree to these terms? Say yes or no.',
  },
  handOver: { hinglish: 'Ab phone {party} ko dein', hindi: 'अब फ़ोन {party} को दें', english: 'Now hand the phone to the {party}' },
  agreedBy: { hinglish: '{party} ne Haan kaha ✓', hindi: '{party} ने हाँ कहा ✓', english: '{party} said yes ✓' },
  waitingFor: { hinglish: '{party} baaki', hindi: '{party} बाकी', english: '{party} pending' },
  progress: { hinglish: '{n} / 2 ne Haan kaha', hindi: '{n} / 2 ने हाँ कहा', english: '{n} of 2 said yes' },
  takeBack: { hinglish: 'Wapas lein', hindi: 'वापस लें', english: 'Take back' },
  voiceMismatch: {
    hinglish: 'Yeh awaaz {party} ki nahi lagti. {party} khud boliye.',
    hindi: 'यह आवाज़ {party} की नहीं लगती। {party} ख़ुद बोलिए।',
    english: "That doesn't sound like the {party}. The {party} must say it themselves.",
  },
  voiceTooShort: { hinglish: 'Awaaz saaf nahi aayi. Thoda lamba boliye: "Haan, main sehmat hoon".', hindi: 'आवाज़ साफ़ नहीं आई। थोड़ा लंबा बोलिए: "हाँ, मैं सहमत हूँ"।', english: 'Not clear. Say a little more: "Yes, I agree".' },
  refused: {
    hinglish: '{party} ne "Nahi" kaha — samjhauta pakka nahi hua. Shartein badlein ya baat dobara karein.',
    hindi: '{party} ने "नहीं" कहा — समझौता पक्का नहीं हुआ। शर्तें बदलें या बात दोबारा करें।',
    english: 'The {party} said "No" — nothing was saved. Change the terms or talk again.',
  },
  changeTerms: { hinglish: 'Shartein badlein', hindi: 'शर्तें बदलें', english: 'Change the terms' },
  startListeningYes: { hinglish: 'Bolne ke liye dabayein', hindi: 'बोलने के लिए दबाएँ', english: 'Tap to speak' },
  practiceYes: { hinglish: 'Practice: {party} ki Haan', hindi: 'अभ्यास: {party} की हाँ', english: 'Practice: {party} says yes' },
  voiceUnavailable: { hinglish: 'Awaaz-pehchaan uplabdh nahi', hindi: 'आवाज़-पहचान उपलब्ध नहीं', english: 'Voice matching unavailable' },

  // Sealing
  sealingTitle: { hinglish: 'Samjhauta pakka ho raha hai…', hindi: 'समझौता पक्का हो रहा है…', english: 'Saving the agreement…' },
  sealingIn: { hinglish: '{n} second mein save hoga', hindi: '{n} सेकंड में सेव होगा', english: 'Saving in {n} seconds' },
  undo: { hinglish: 'Ruko, wapas', hindi: 'रुको, वापस', english: 'Wait, undo' },
  sealFailed: { hinglish: 'Save nahi ho paaya — dobara koshish karein', hindi: 'सेव नहीं हो पाया — दोबारा कोशिश करें', english: 'Could not save — try again' },

  // Done / receipt
  doneTitle: { hinglish: 'Samjhauta pakka', hindi: 'समझौता पक्का', english: 'Agreement saved' },
  doneSpoken: {
    hinglish: 'Samjhauta pakka ho gaya. Ab karigar ko copy bhejiye.',
    hindi: 'समझौता पक्का हो गया। अब कारीगर को कॉपी भेजिए।',
    english: 'The agreement is saved. Now send a copy to the worker.',
  },
  practiceDoneTitle: { hinglish: 'Practice poori', hindi: 'अभ्यास पूरा', english: 'Practice complete' },
  practiceDoneBody: {
    hinglish: 'Aisa hi asli samjhauta banega. Yeh save nahi hua.',
    hindi: 'ऐसा ही असली समझौता बनेगा। यह सेव नहीं हुआ।',
    english: 'A real agreement works the same way. This one was not saved.',
  },
  startReal: { hinglish: 'Asli samjhauta shuru karein', hindi: 'असली समझौता शुरू करें', english: 'Start a real agreement' },
  sendCopy: { hinglish: 'Copy bhejein', hindi: 'कॉपी भेजें', english: 'Send a copy' },
  sendCopyTo: { hinglish: 'Karigar ko copy bhejein', hindi: 'कारीगर को कॉपी भेजें', english: 'Send a copy to the worker' },
  viaWhatsapp: { hinglish: 'WhatsApp par', hindi: 'WhatsApp पर', english: 'On WhatsApp' },
  viaTelegram: { hinglish: 'Telegram par', hindi: 'Telegram पर', english: 'On Telegram' },
  viaShare: { hinglish: 'Kisi aur app se', hindi: 'किसी और ऐप से', english: 'Another app' },
  phoneNumber: { hinglish: 'Phone number (agar contact mein nahi)', hindi: 'फ़ोन नंबर (अगर कॉन्टैक्ट में नहीं)', english: 'Phone number (if not in contacts)' },
  phoneHelp: { hinglish: '10 ank, jaise 98xxxxxxxx', hindi: '10 अंक, जैसे 98xxxxxxxx', english: '10 digits, e.g. 98xxxxxxxx' },
  phoneInvalid: { hinglish: '10 ank ka number likhein', hindi: '10 अंक का नंबर लिखें', english: 'Enter a 10-digit number' },
  copySent: {
    hinglish: 'Copy bhejne ke liye {via} khola gaya ({when}). Pakka karein ki message chala gaya.',
    hindi: 'कॉपी भेजने के लिए {via} खोला गया ({when})। पक्का करें कि संदेश चला गया।',
    english: 'Opened {via} to send a copy ({when}). Make sure the message was actually sent.',
  },
  copyNotSent: { hinglish: 'Abhi copy nahi bheji gayi', hindi: 'अभी कॉपी नहीं भेजी गई', english: 'No copy sent yet' },
  saveImage: { hinglish: 'Raseed ki photo save karein', hindi: 'रसीद की फ़ोटो सेव करें', english: 'Save receipt image' },
  hearAgreement: { hinglish: 'Samjhauta padhkar sunayein', hindi: 'समझौता पढ़कर सुनाएँ', english: 'Read the agreement aloud' },
  playRecording: { hinglish: 'Recording sunein', hindi: 'रिकॉर्डिंग सुनें', english: 'Play the recording' },
  hearTranscript: { hinglish: 'Likhawat padhkar sunayein', hindi: 'लिखावट पढ़कर सुनाएँ', english: 'Hear the transcript read aloud' },
  stop: { hinglish: 'Rokein', hindi: 'रोकें', english: 'Stop' },
  nextAgreement: { hinglish: 'Agla samjhauta', hindi: 'अगला समझौता', english: 'Next agreement' },
  receiptTitle: { hinglish: 'Samjhauta #{id}', hindi: 'समझौता #{id}', english: 'Agreement #{id}' },
  verifyOk: {
    hinglish: 'Is phone ke record se mel khata hai — save hone ke baad koi badlaav nahi.',
    hindi: 'इस फ़ोन के रिकॉर्ड से मेल खाता है — सेव होने के बाद कोई बदलाव नहीं।',
    english: "Matches this phone's record — unchanged since it was saved.",
  },
  verifyTampered: { hinglish: 'Record badla gaya hai — shartein fingerprint se mel nahi khaatin.', hindi: 'रिकॉर्ड बदला गया है — शर्तें फ़िंगरप्रिंट से मेल नहीं खातीं।', english: 'The record was changed — terms do not match the fingerprint.' },
  verifyAudioMissing: { hinglish: 'Recording is phone par nahi mili.', hindi: 'रिकॉर्डिंग इस फ़ोन पर नहीं मिली।', english: 'The recording is not on this phone.' },
  verifyAudioMismatch: { hinglish: 'Recording badli gayi hai.', hindi: 'रिकॉर्डिंग बदली गई है।', english: 'The recording was changed.' },
  legalLine: {
    hinglish: 'Yeh bole gaye samjhaute ka record hai, sarkari registered contract nahi.',
    hindi: 'यह बोले गए समझौते का रिकॉर्ड है, सरकारी रजिस्टर्ड कॉन्ट्रैक्ट नहीं।',
    english: 'A record of a spoken agreement, not a registered legal contract.',
  },
  termsHeading: { hinglish: 'Shartein', hindi: 'शर्तें', english: 'Terms' },
  consentHeading: { hinglish: 'Kisne kab Haan kaha', hindi: 'किसने कब हाँ कहा', english: 'Who said yes, and when' },
  consentLine: { hinglish: '{party}: {how} · {when}', hindi: '{party}: {how} · {when}', english: '{party}: {how} · {when}' },
  byVoiceMatched: { hinglish: 'apni awaaz mein (awaaz mili)', hindi: 'अपनी आवाज़ में (आवाज़ मिली)', english: 'in their own voice (voice matched)' },
  byVoiceUnchecked: { hinglish: 'bolkar (awaaz-pehchaan uplabdh nahi thi)', hindi: 'बोलकर (आवाज़-पहचान उपलब्ध नहीं थी)', english: 'by voice (voice matching unavailable)' },
  byTapOld: { hinglish: 'button dabakar', hindi: 'बटन दबाकर', english: 'by tapping a button' },
  recordingAgreed: { hinglish: 'Dono ne recording ke liye haan kaha', hindi: 'दोनों ने रिकॉर्डिंग के लिए हाँ कहा', english: 'Both agreed to be recorded' },
  audioKept: { hinglish: 'Poori awaaz saboot ke liye save hai', hindi: 'पूरी आवाज़ सबूत के लिए सेव है', english: 'Full audio kept as proof' },
  audioNotKept: { hinglish: 'Sirf likhawat save hai, awaaz nahi', hindi: 'सिर्फ़ लिखावट सेव है, आवाज़ नहीं', english: 'Only the transcript is kept, not the audio' },
  replaces: { hinglish: 'Yeh #{id} ki jagah leta hai', hindi: 'यह #{id} की जगह लेता है', english: 'Replaces #{id}' },
  replacedBy: { hinglish: '#{id} ne iski jagah le li', hindi: '#{id} ने इसकी जगह ले ली', english: 'Replaced by #{id}' },
  receiptCode: { hinglish: 'Jaanch code', hindi: 'जाँच कोड', english: 'Check code' },
  renew: { hinglish: 'Badlav / naya samjhauta isse', hindi: 'बदलाव / इससे नया समझौता', english: 'Change or renew' },
  renewHint: {
    hinglish: 'Nayi baatcheet mein jo badla, sirf woh boliye. Baaki purani shartein rahengi.',
    hindi: 'नई बातचीत में जो बदला, सिर्फ़ वह बोलिए। बाकी पुरानी शर्तें रहेंगी।',
    english: 'Talk only about what changes. Everything else is carried over.',
  },
  technical: { hinglish: 'Technical jaankari', hindi: 'तकनीकी जानकारी', english: 'Technical details' },
  deleteAgreement: { hinglish: 'Yeh samjhauta hataayein', hindi: 'यह समझौता हटाएँ', english: 'Delete this agreement' },
  deleteWarn: {
    hinglish: 'Agar sirf aapke paas copy hai to saboot khatam ho jaayega. Ek nishaan list mein rahega.',
    hindi: 'अगर सिर्फ़ आपके पास कॉपी है तो सबूत ख़त्म हो जाएगा। एक निशान सूची में रहेगा।',
    english: 'If this is the only copy, the proof is gone. A marker stays in the list.',
  },
  holdToDelete: { hinglish: 'Hataane ke liye dabaakar rakhein', hindi: 'हटाने के लिए दबाकर रखें', english: 'Press and hold to delete' },
  deletedStub: { hinglish: '#{id} hataya gaya · {when}', hindi: '#{id} हटाया गया · {when}', english: '#{id} deleted · {when}' },

  // Agreements list
  agreementsTitle: { hinglish: 'Saare samjhaute', hindi: 'सारे समझौते', english: 'All agreements' },
  search: { hinglish: 'Naam, kaam ya rakam se dhoondhein', hindi: 'नाम, काम या रकम से ढूँढें', english: 'Search by name, work or amount' },
  noAgreements: {
    hinglish: 'Abhi koi samjhauta nahi. Pehla samjhauta banane ke liye "Baat shuru karein" dabayein.',
    hindi: 'अभी कोई समझौता नहीं। पहला समझौता बनाने के लिए "बात शुरू करें" दबाएँ।',
    english: 'No agreements yet. Tap "Start talking" to make the first one.',
  },
  noResults: { hinglish: '"{q}" se koi samjhauta nahi mila.', hindi: '"{q}" से कोई समझौता नहीं मिला।', english: 'No agreement matches "{q}".' },
  groupByWorker: { hinglish: 'Karigar ke hisaab se', hindi: 'कारीगर के हिसाब से', english: 'Group by worker' },
  storageWarn: {
    hinglish: 'Phone mein {n} samjhaute hain. Backup le lein (Settings → Backup).',
    hindi: 'फ़ोन में {n} समझौते हैं। बैकअप ले लें (सेटिंग्स → बैकअप)।',
    english: '{n} agreements on this phone. Take a backup (Settings → Backup).',
  },

  // Verify a receipt
  verifyTitle: { hinglish: 'Raseed jaanchein', hindi: 'रसीद जाँचें', english: 'Check a receipt' },
  verifyHint: {
    hinglish: 'WhatsApp/Telegram par mila poora message ya uska jaanch code yahan chipkaayein.',
    hindi: 'WhatsApp/Telegram पर मिला पूरा संदेश या उसका जाँच कोड यहाँ चिपकाएँ।',
    english: 'Paste the whole message you received on WhatsApp/Telegram, or its check code.',
  },
  pasteLabel: { hinglish: 'Raseed ka message ya code', hindi: 'रसीद का संदेश या कोड', english: 'Receipt message or code' },
  choosePhoto: { hinglish: 'Raseed ki photo chunein', hindi: 'रसीद की फ़ोटो चुनें', english: 'Choose a receipt photo' },
  check: { hinglish: 'Jaanchein', hindi: 'जाँचें', english: 'Check' },
  checkIntact: {
    hinglish: 'Shartein apni digital chhaap se mel khaati hain — inmein badlaav nahi kiya gaya.',
    hindi: 'शर्तें अपने फ़िंगरप्रिंट से मेल खाती हैं — इनमें बदलाव नहीं किया गया।',
    english: 'The terms match their fingerprint — they were not edited.',
  },
  checkAltered: { hinglish: 'Shartein fingerprint se mel nahi khaatin — raseed badli gayi hai.', hindi: 'शर्तें फ़िंगरप्रिंट से मेल नहीं खातीं — रसीद बदली गई है।', english: 'The terms do not match their fingerprint — this receipt was changed.' },
  checkBroken: {
    hinglish: 'Jaanch code toota hua ya badla hua hai — is raseed par bharosa na karein. Bhejne wale se nayi copy maangein.',
    hindi: 'जाँच कोड टूटा हुआ या बदला हुआ है — इस रसीद पर भरोसा न करें। भेजने वाले से नई कॉपी माँगें।',
    english: 'The check code is damaged or was changed — do not trust this receipt. Ask the sender for a fresh copy.',
  },
  audioLost: { hinglish: 'Awaaz save ki gayi thi, par is phone par ab nahi mili', hindi: 'आवाज़ सेव की गई थी, पर इस फ़ोन पर अब नहीं मिली', english: 'Audio was kept, but it is no longer on this phone' },
  copySentShort: { hinglish: 'Copy bhejne ke liye khola gaya', hindi: 'कॉपी भेजने के लिए खोला गया', english: 'Copy share opened' },
  copyCode: { hinglish: 'Jaanch code copy karein', hindi: 'जाँच कोड कॉपी करें', english: 'Copy the check code' },
  copied: { hinglish: 'Copy ho gaya', hindi: 'कॉपी हो गया', english: 'Copied' },
  shortCodeLabel: { hinglish: 'Chhota code (pehchaan ke liye)', hindi: 'छोटा कोड (पहचान के लिए)', english: 'Short code (to identify it)' },
  shortFound: {
    hinglish: 'Is phone par yeh code samjhauta #{id} ka hai. Poori jaanch ke liye message ka lamba code chipkaayein.',
    hindi: 'इस फ़ोन पर यह कोड समझौता #{id} का है। पूरी जाँच के लिए संदेश का लंबा कोड चिपकाएँ।',
    english: 'On this phone this code belongs to agreement #{id}. For a full check, paste the long code from the message.',
  },
  shortNotFound: {
    hinglish: 'Yeh chhota code is phone ke kisi samjhaute ka nahi hai. Poori jaanch ke liye message ka lamba code chipkaayein.',
    hindi: 'यह छोटा कोड इस फ़ोन के किसी समझौते का नहीं है। पूरी जाँच के लिए संदेश का लंबा कोड चिपकाएँ।',
    english: 'This short code does not match any agreement on this phone. For a full check, paste the long code from the message.',
  },
  deletedNotice: { hinglish: 'Samjhauta #{id} hataya gaya', hindi: 'समझौता #{id} हटाया गया', english: 'Agreement #{id} deleted' },
  deletedHeading: { hinglish: 'Hataye gaye samjhaute', hindi: 'हटाए गए समझौते', english: 'Deleted agreements' },
  resultsCount: { hinglish: '{n} samjhaute mile', hindi: '{n} समझौते मिले', english: '{n} agreements found' },
  pinConfirm: { hinglish: 'PIN dobara daalein', hindi: 'PIN दोबारा डालें', english: 'Enter the PIN again' },
  pinMismatch: { hinglish: 'Dono PIN alag hain', hindi: 'दोनों PIN अलग हैं', english: 'The PINs do not match' },
  pinForget: { hinglish: 'PIN bhool gaye to samjhaute nahi khulenge. Backup lekar rakhein.', hindi: 'PIN भूल गए तो समझौते नहीं खुलेंगे। बैकअप लेकर रखें।', english: 'If you forget the PIN the agreements cannot be opened. Keep a backup.' },
  currentPin: { hinglish: 'Abhi ka PIN', hindi: 'अभी का PIN', english: 'Current PIN' },
  checkInvalid: { hinglish: 'Isme Zubaan ka jaanch code nahi mila.', hindi: 'इसमें ज़ुबान का जाँच कोड नहीं मिला।', english: 'No Zubaan check code found in this.' },
  checkLocalSame: { hinglish: 'Is phone par bhi yahi samjhauta save hai.', hindi: 'इस फ़ोन पर भी यही समझौता सेव है।', english: 'This phone holds the same agreement.' },
  checkLocalDifferent: { hinglish: 'Is phone par isi number ka samjhauta alag hai!', hindi: 'इस फ़ोन पर इसी नंबर का समझौता अलग है!', english: 'This phone holds a DIFFERENT agreement with this number!' },
  checkLocalNone: { hinglish: 'Yeh samjhauta is phone par save nahi hai.', hindi: 'यह समझौता इस फ़ोन पर सेव नहीं है।', english: 'This agreement is not saved on this phone.' },
  checkLimit: {
    hinglish: 'Dhyan dein: yeh jaanch batati hai ki shartein badli nahi gayin; yeh nahi ki kisne banaya.',
    hindi: 'ध्यान दें: यह जाँच बताती है कि शर्तें बदली नहीं गईं; यह नहीं कि किसने बनाया।',
    english: 'Note: this shows the terms were not edited; it does not prove who made it.',
  },
  noScan: { hinglish: 'Is phone par photo se QR padhna uplabdh nahi — message chipkaayein.', hindi: 'इस फ़ोन पर फ़ोटो से QR पढ़ना उपलब्ध नहीं — संदेश चिपकाएँ।', english: 'Reading a QR from a photo is not available here — paste the message instead.' },

  // Lock
  lockTitle: { hinglish: 'Zubaan band hai', hindi: 'ज़ुबान बंद है', english: 'Zubaan is locked' },
  pinLabel: { hinglish: '4 ank ka PIN', hindi: '4 अंक का PIN', english: '4-digit PIN' },
  unlock: { hinglish: 'Kholein', hindi: 'खोलें', english: 'Unlock' },
  wrongPin: { hinglish: 'PIN galat hai', hindi: 'PIN ग़लत है', english: 'Wrong PIN' },

  // Settings
  basic: { hinglish: 'Aam', hindi: 'सामान्य', english: 'Basic' },
  advanced: { hinglish: 'Advanced / Technical', hindi: 'एडवांस्ड / तकनीकी', english: 'Advanced / Technical' },
  showEnglish: { hinglish: 'Har jagah English bhi dikhayein', hindi: 'हर जगह English भी दिखाएँ', english: 'Show Hinglish too' },
  voicePrompts: { hinglish: 'Har kadam bolkar batayein', hindi: 'हर कदम बोलकर बताएँ', english: 'Speak every step aloud' },
  voiceSpeed: { hinglish: 'Bolne ki raftaar', hindi: 'बोलने की रफ़्तार', english: 'Voice speed' },
  slow: { hinglish: 'Dheere', hindi: 'धीरे', english: 'Slow' },
  normal: { hinglish: 'Normal', hindi: 'सामान्य', english: 'Normal' },
  fast: { hinglish: 'Tez', hindi: 'तेज़', english: 'Fast' },
  hideAmounts: { hinglish: 'List mein rakam chhupayein', hindi: 'सूची में रकम छुपाएँ', english: 'Hide amounts in lists' },
  appLock: { hinglish: 'App lock (PIN)', hindi: 'ऐप लॉक (PIN)', english: 'App lock (PIN)' },
  setPin: { hinglish: 'PIN lagaayein', hindi: 'PIN लगाएँ', english: 'Set PIN' },
  removePin: { hinglish: 'PIN hataayein', hindi: 'PIN हटाएँ', english: 'Remove PIN' },
  pinSet: { hinglish: 'PIN laga hai', hindi: 'PIN लगा है', english: 'PIN is set' },
  backup: { hinglish: 'Backup (saare samjhaute file mein)', hindi: 'बैकअप (सारे समझौते फ़ाइल में)', english: 'Backup (all agreements to a file)' },
  restore: { hinglish: 'Backup se wapas laayein', hindi: 'बैकअप से वापस लाएँ', english: 'Restore from backup' },
  restored: { hinglish: '{n} samjhaute wapas aaye', hindi: '{n} समझौते वापस आए', english: '{n} agreements restored' },
  backupWarn: {
    hinglish: 'Is file mein saari shartein aur baatcheet likhi hai, bina PIN ke. Ise surakshit jagah rakhein.',
    hindi: 'इस फ़ाइल में सारी शर्तें और बातचीत लिखी है, बिना PIN के। इसे सुरक्षित जगह रखें।',
    english: 'This file contains every agreement and transcript, without a PIN. Keep it somewhere safe.',
  },
  deleteAllPin: { hinglish: 'App lock ka PIN bhi daalein', hindi: 'ऐप लॉक का PIN भी डालें', english: 'Also enter the app-lock PIN' },
  deleteAll: { hinglish: 'Saara data mitaayein', hindi: 'सारा डेटा मिटाएँ', english: 'Delete all data' },
  deleteAllConfirm: { hinglish: 'Pakka karne ke liye MITAO likhein', hindi: 'पक्का करने के लिए MITAO लिखें', english: 'Type MITAO to confirm' },
  cloudDisclosure: {
    hinglish: 'Chalu karne par baatcheet ki likhawat {p} ko bheji jaayegi.',
    hindi: 'चालू करने पर बातचीत की लिखावट {p} को भेजी जाएगी।',
    english: 'Turning this on sends the conversation transcript to {p}.',
  },
  savedNote: { hinglish: 'Badlav turant lagu hote hain.', hindi: 'बदलाव तुरंत लागू होते हैं।', english: 'Changes apply immediately.' },

  // Welcome
  welcomeTitle: { hinglish: 'Zubaan mein swagat hai', hindi: 'ज़ुबान में स्वागत है', english: 'Welcome to Zubaan' },
  welcomeHow: { hinglish: 'Kaise kaam karta hai', hindi: 'कैसे काम करता है', english: 'How it works' },
  how1: { hinglish: 'Karigar aur malik aaram se baat karein — phone sunta hai.', hindi: 'कारीगर और मालिक आराम से बात करें — फ़ोन सुनता है।', english: 'The worker and employer talk — the phone listens.' },
  how2: { hinglish: 'Zubaan shartein padhkar sunata hai, aap jaanchte hain.', hindi: 'ज़ुबान शर्तें पढ़कर सुनाता है, आप जाँचते हैं।', english: 'Zubaan reads the terms back; you check them.' },
  how3: { hinglish: 'Dono apni awaaz mein Haan kehte hain — raseed ban jaati hai.', hindi: 'दोनों अपनी आवाज़ में हाँ कहते हैं — रसीद बन जाती है।', english: 'Both say yes in their own voice — a receipt is made.' },
  allowMic: { hinglish: 'Mic chalu karein', hindi: 'माइक चालू करें', english: 'Allow microphone' },
  micWhy: {
    hinglish: 'Sunne ke liye mic chahiye. Recording is phone par save hoti hai.',
    hindi: 'सुनने के लिए माइक चाहिए। रिकॉर्डिंग इस फ़ोन पर सेव होती है।',
    english: 'Zubaan needs the microphone to listen. Recordings are saved on this phone.',
  },
  micLater: {
    hinglish: 'Agar phone poochhe to "Allow" dabayein. Mana karne par baad mein phone settings se chalu kar sakte hain.',
    hindi: 'अगर फ़ोन पूछे तो "Allow" दबाएँ। मना करने पर बाद में फ़ोन सेटिंग्स से चालू कर सकते हैं।',
    english: 'If the phone asks, tap "Allow". If you refuse, you can turn it on later in phone settings.',
  },
  next: { hinglish: 'Aage', hindi: 'आगे', english: 'Next' },

  // Notices from the state machine
  micBlockedTitle: { hinglish: 'Mic band hai', hindi: 'माइक बंद है', english: 'Microphone is blocked' },
  micBlockedBody: {
    hinglish: 'Phone ki settings mein Zubaan ko mic ki anumati dein, phir "Mic dobara try karein" dabayein.',
    hindi: 'फ़ोन की सेटिंग्स में ज़ुबान को माइक की अनुमति दें, फिर "माइक दोबारा चालू करें" दबाएँ।',
    english: 'Allow the microphone for Zubaan in phone settings, then tap "Try mic again".',
  },
  micUnsupportedTitle: { hinglish: 'Is browser mein awaaz-pehchaan nahi', hindi: 'इस ब्राउज़र में आवाज़-पहचान नहीं', english: 'Speech recognition is not available here' },
  micUnsupportedBody: {
    hinglish: 'Chrome ya Safari mein kholein. Tab tak Practice kar sakte hain.',
    hindi: 'Chrome या Safari में खोलें। तब तक अभ्यास कर सकते हैं।',
    english: 'Open in Chrome or Safari. You can practise meanwhile.',
  },
  micErrorTitle: { hinglish: 'Mic shuru nahi hua', hindi: 'माइक शुरू नहीं हुआ', english: 'Microphone failed to start' },
  micErrorBody: { hinglish: 'Dobara koshish karein.', hindi: 'दोबारा कोशिश करें।', english: 'Please try again.' },
  undoTitle: { hinglish: 'Ruk gaya', hindi: 'रुक गया', english: 'Stopped' },
  undoBody: {
    hinglish: 'Samjhauta pakka nahi hua. Dono ko dobara Haan kehna hoga.',
    hindi: 'समझौता पक्का नहीं हुआ। दोनों को दोबारा हाँ कहना होगा।',
    english: 'Nothing was saved. Both need to say yes again.',
  },
  aiNotice: { hinglish: 'AI ki chetavni', hindi: 'AI की चेतावनी', english: 'AI warning' },
  storageFull: {
    hinglish: 'Phone ki jagah bhar gayi hai — backup lekar jagah khaali karein.',
    hindi: 'फ़ोन की जगह भर गई है — बैकअप लेकर जगह ख़ाली करें।',
    english: 'Phone storage is full — take a backup and free some space.',
  },
  dismiss: { hinglish: 'Band karein', hindi: 'बंद करें', english: 'Dismiss' },
  languageGroup: { hinglish: 'Bhasha', hindi: 'भाषा', english: 'Language' },

  // Understanding settings
  modeAuto: { hinglish: 'Auto — phone ka AI pehle', hindi: 'ऑटो — फ़ोन का AI पहले', english: 'Auto — phone AI first' },
  modeAutoDetail: {
    hinglish: 'Phone ka apna AI samjhega; na ho to cloud (key ho to), phir seedhe niyam.',
    hindi: 'फ़ोन का अपना AI समझेगा; न हो तो क्लाउड (की हो तो), फिर सीधे नियम।',
    english: "The phone's own AI understands first; otherwise cloud (if a key is set), then simple rules.",
  },
  modeBasic: { hinglish: 'Sirf seedhe niyam', hindi: 'सिर्फ़ सीधे नियम', english: 'Simple rules only' },
  modeBasicDetail: { hinglish: 'Hamesha offline niyam.', hindi: 'हमेशा ऑफ़लाइन नियम।', english: 'Always offline rules.' },
  onThisDevice: { hinglish: 'Is device par', hindi: 'इस डिवाइस पर', english: 'On this device' },
  noOnDeviceAi: {
    hinglish: 'Yahan on-device AI nahi — seedhe niyam (ya key ho to cloud) use honge.',
    hindi: 'यहाँ ऑन-डिवाइस AI नहीं — सीधे नियम (या की हो तो क्लाउड) इस्तेमाल होंगे।',
    english: 'No on-device AI here — simple rules (or cloud with a key) will be used.',
  },
  statusAvailable: { hinglish: 'Taiyaar', hindi: 'तैयार', english: 'Ready' },
  statusDownloadable: { hinglish: 'Download karna hoga', hindi: 'डाउनलोड करना होगा', english: 'Needs download' },
  statusDownloading: { hinglish: 'Download ho raha hai', hindi: 'डाउनलोड हो रहा है', english: 'Downloading' },
  statusUnavailable: { hinglish: 'Uplabdh nahi', hindi: 'उपलब्ध नहीं', english: 'Not available' },
  reasonDeviceNotEligible: { hinglish: 'Yeh device Apple Intelligence support nahi karta', hindi: 'यह डिवाइस Apple Intelligence सपोर्ट नहीं करता', english: 'This device does not support Apple Intelligence' },
  reasonAiNotEnabled: { hinglish: 'Settings → Apple Intelligence chalu karein', hindi: 'सेटिंग्स → Apple Intelligence चालू करें', english: 'Turn on Apple Intelligence in Settings' },
  reasonModelNotReady: { hinglish: 'Model abhi taiyaar ho raha hai', hindi: 'मॉडल अभी तैयार हो रहा है', english: 'The model is still preparing' },
  reasonUnsupported: { hinglish: 'Is phone mein Gemini Nano nahi hai', hindi: 'इस फ़ोन में Gemini Nano नहीं है', english: 'This phone does not support Gemini Nano' },
  reasonRequiresIos26: { hinglish: 'iOS 26 aur Apple Intelligence wala iPhone chahiye', hindi: 'iOS 26 और Apple Intelligence वाला iPhone चाहिए', english: 'Needs an iPhone with iOS 26 and Apple Intelligence' },
  reasonPluginError: { hinglish: 'Phone ke AI se baat nahi ho paayi', hindi: 'फ़ोन के AI से बात नहीं हो पाई', english: 'Could not reach the on-device AI' },
  reasonKeyNotSet: { hinglish: 'Key nahi daali', hindi: 'की नहीं डाली', english: 'Key not set' },
  downloadNano: { hinglish: 'Gemini Nano download karein', hindi: 'Gemini Nano डाउनलोड करें', english: 'Download Gemini Nano' },
  cloudOff: { hinglish: 'Cloud band', hindi: 'क्लाउड बंद', english: 'Cloud off' },
  cloudOptional: { hinglish: 'Cloud AI (zaroori nahi)', hindi: 'क्लाउड AI (ज़रूरी नहीं)', english: 'Cloud AI (optional)' },
  keySet: { hinglish: 'Key daali hui hai', hindi: 'की डाली हुई है', english: 'Key is set' },
  keyNotSet: { hinglish: 'Key nahi daali — seedhe niyam use honge', hindi: 'की नहीं डाली — सीधे नियम इस्तेमाल होंगे', english: 'Key not set — simple rules will be used' },
  ok: { hinglish: 'Theek hai', hindi: 'ठीक है', english: 'OK' },

  // AI panel and engine places
  aiReadTerms: { hinglish: 'Shartein AI ne padhi hain, neeche dekhein.', hindi: 'शर्तें AI ने पढ़ी हैं, नीचे देखें।', english: 'The terms were read by AI and are shown below.' },
  whereOnPhone: { hinglish: 'aapke phone par', hindi: 'आपके फ़ोन पर', english: 'on your phone' },
  whereOnComputer: { hinglish: 'is computer par', hindi: 'इस कंप्यूटर पर', english: 'on this computer' },
  whereCloud: { hinglish: 'cloud mein', hindi: 'क्लाउड में', english: 'in the cloud' },
  whereOffline: { hinglish: 'offline', hindi: 'ऑफ़लाइन', english: 'offline' },

  // Term suggestions (options separated by |)
  durationSuggestions: {
    hinglish: '1 din|3 din|1 hafta|1 mahina|Lagatar (mahina-dar-mahina)',
    hindi: '1 दिन|3 दिन|1 हफ़्ता|1 महीना|लगातार (महीने-दर-महीने)',
    english: '1 day|3 days|1 week|1 month|Ongoing (month-to-month)',
  },
  settlementSuggestions: {
    hinglish: 'Roz shaam (rozana)|Har Shanivar|Kaam khatam hone par|Har mahine ki 1 tareekh',
    hindi: 'रोज़ शाम|हर शनिवार|काम पूरा होने पर|हर महीने की 1 तारीख',
    english: 'Every evening (daily)|Every Saturday|On job completion|1st of every month',
  },

  // Background listening notification
  keepaliveTitle: { hinglish: 'Zubaan sun raha hai', hindi: 'ज़ुबान सुन रहा है', english: 'Zubaan is listening' },
  keepaliveBody: { hinglish: 'Baatcheet record ho rahi hai. Rokne ke liye app kholein.', hindi: 'बातचीत रिकॉर्ड हो रही है। रोकने के लिए ऐप खोलें।', english: 'Recording the conversation. Open the app to stop.' },

  // Conflicting amounts
  conflictTitle: { hinglish: 'Do alag rakam boli gayi — kaunsi sahi hai?', hindi: 'दो अलग रकम बोली गईं — कौन-सी सही है?', english: 'Two different amounts were said — which is right?' },
  conflictHint: {
    hinglish: 'Dono milkar sahi rakam chunein. Chunne ke baad hi aage badh sakte hain.',
    hindi: 'दोनों मिलकर सही रकम चुनें। चुनने के बाद ही आगे बढ़ सकते हैं।',
    english: 'Choose the right amount together. You can continue only after choosing.',
  },
  conflictHeardAt: { hinglish: 'baat mein bola gaya: "{quote}"', hindi: 'बात में बोला गया: "{quote}"', english: 'said in the conversation: "{quote}"' },
  conflictBlocker: { hinglish: 'sahi rakam', hindi: 'सही रकम', english: 'the right amount' },

  // Voice match field test
  vtOpen: { hinglish: 'Awaaz-pehchaan jaanch (field test)', hindi: 'आवाज़-पहचान जाँच (फ़ील्ड टेस्ट)', english: 'Voice match test (field test)' },
  vtTitle: { hinglish: 'Awaaz-pehchaan jaanch', hindi: 'आवाज़-पहचान जाँच', english: 'Voice match test' },
  vtIntro: {
    hinglish: 'Do log baari-baari bolein. Har koshish ke ank sirf is phone par save hote hain, taaki asli logon ke saath awaaz-pehchaan ko jaancha ja sake. Recording save nahi hoti.',
    hindi: 'दो लोग बारी-बारी बोलें। हर कोशिश के अंक सिर्फ़ इस फ़ोन पर सेव होते हैं, ताकि असली लोगों के साथ आवाज़-पहचान को जाँचा जा सके। रिकॉर्डिंग सेव नहीं होती।',
    english: 'Two people take turns speaking. Each attempt stores only its scores on this phone, so voice matching can be checked with real people. No recording is kept.',
  },
  vtPerson: { hinglish: 'Vyakti {n}', hindi: 'व्यक्ति {n}', english: 'Person {n}' },
  vtEnrol: { hinglish: '{who}: apna naam boliye aur "haan" kahiye', hindi: '{who}: अपना नाम बोलिए और "हाँ" कहिए', english: '{who}: say your name and "yes"' },
  vtTry: { hinglish: '{who} bolein: "Haan, main sehmat hoon"', hindi: '{who} बोलें: "हाँ, मैं सहमत हूँ"', english: '{who} says: "Yes, I agree"' },
  vtResult: { hinglish: '{who} ki koshish: {verdict} (apni awaaz {own}, doosri {other})', hindi: '{who} की कोशिश: {verdict} (अपनी आवाज़ {own}, दूसरी {other})', english: "{who}'s attempt: {verdict} (own voice {own}, other {other})" },
  vtMatch: { hinglish: 'mila', hindi: 'मिला', english: 'matched' },
  vtMismatch: { hinglish: 'nahi mila', hindi: 'नहीं मिला', english: 'not matched' },
  vtShort: { hinglish: 'bahut chhota', hindi: 'बहुत छोटा', english: 'too short' },
  vtSame: { hinglish: 'Dono naam-awaaz ki samanta: {s}', hindi: 'दोनों आवाज़ों की समानता: {s}', english: 'Similarity of the two enrolled voices: {s}' },
  vtCount: { hinglish: '{n} koshishein save hain', hindi: '{n} कोशिशें सेव हैं', english: '{n} attempts saved' },
  vtExport: { hinglish: 'Ank CSV file mein save karein', hindi: 'अंक CSV फ़ाइल में सेव करें', english: 'Save scores as a CSV file' },
  vtClear: { hinglish: 'Saare ank mitaayein', hindi: 'सारे अंक मिटाएँ', english: 'Delete all scores' },
  vtRestart: { hinglish: 'Naye do log', hindi: 'नए दो लोग', english: 'New pair of people' },
  vtNoAudio: {
    hinglish: 'Is phone par awaaz record nahi ho sakti, isliye jaanch nahi ho sakti.',
    hindi: 'इस फ़ोन पर आवाज़ रिकॉर्ड नहीं हो सकती, इसलिए जाँच नहीं हो सकती।',
    english: 'This phone cannot record the audio, so the test cannot run.',
  },

  // Persona-test follow-up
  nameNotHeard: { hinglish: 'naam nahi suna — baad mein likh sakte hain', hindi: 'नाम नहीं सुना — बाद में लिख सकते हैं', english: 'name not heard — you can type it later' },
  messageMismatch: {
    hinglish: 'Dhyan dein: message mein {amount} likha hai, par asli raseed kuch aur kehti hai. Sirf neeche ki jaanchi hui shartein maanein.',
    hindi: 'ध्यान दें: संदेश में {amount} लिखा है, पर असली रसीद कुछ और कहती है। सिर्फ़ नीचे की जाँची हुई शर्तें मानें।',
    english: 'Careful: the message says {amount}, but the real receipt says something else. Trust only the checked terms below.',
  },
  onlyCodeCounts: {
    hinglish: 'Sirf jaanch code se nikli shartein pakki hain; message ka baaki likha badla ja sakta hai.',
    hindi: 'सिर्फ़ जाँच कोड से निकली शर्तें पक्की हैं; संदेश का बाकी लिखा बदला जा सकता है।',
    english: 'Only the terms from the check code are verified; the rest of the message text can be edited.',
  },
  notSaidYet: { hinglish: 'Abhi tay nahi', hindi: 'अभी तय नहीं', english: 'Not decided yet' },
  heardNothing: { hinglish: 'Kuch suna nahi gaya. Phone paas laakar boliye.', hindi: 'कुछ सुना नहीं गया। फ़ोन पास लाकर बोलिए।', english: 'Nothing was heard. Bring the phone closer and speak.' },
  heardNoYes: { hinglish: 'Suna: "{heard}" — isme "Haan" ya "Nahi" nahi mila. Dobara boliye.', hindi: 'सुना: "{heard}" — इसमें "हाँ" या "नहीं" नहीं मिला। दोबारा बोलिए।', english: 'Heard: "{heard}" — no "yes" or "no" in it. Please say it again.' },
  confirmHeardYes: {
    hinglish: '{party}, aapki awaaz pehchaan li gayi, par shabd saaf nahi sune. Suna gaya: "{heard}". Kya aapne Haan kaha?',
    hindi: '{party}, आपकी आवाज़ पहचान ली गई, पर शब्द साफ़ नहीं सुने। सुना गया: "{heard}"। क्या आपने हाँ कहा?',
    english: '{party}, your voice was recognised but the words were unclear. Heard: "{heard}". Did you say yes?',
  },
  confirmHeardYesButton: { hinglish: 'Haan, maine Haan kaha', hindi: 'हाँ, मैंने हाँ कहा', english: 'Yes, I said yes' },
  byVoiceTapConfirmed: {
    hinglish: 'apni awaaz mein (awaaz mili; shabd saaf na sunne par button se pakka kiya)',
    hindi: 'अपनी आवाज़ में (आवाज़ मिली; शब्द साफ़ न सुनने पर बटन से पक्का किया)',
    english: 'in their own voice (voice matched; words unclear, confirmed with a button)',
  },
  wageHigh: { hinglish: '{amount} bahut zyada lagta hai — kya yeh sahi hai?', hindi: '{amount} बहुत ज़्यादा लगता है — क्या यह सही है?', english: '{amount} looks very high — is it right?' },
  advanceMentioned: {
    hinglish: 'Advance ki baat hui, par uski rakam nahi mili. "Saath mein milega" mein likhein, jaise "Advance ₹7,000".',
    hindi: 'एडवांस की बात हुई, पर उसकी रकम नहीं मिली। "साथ में मिलेगा" में लिखें, जैसे "एडवांस ₹7,000"।',
    english: 'An advance was mentioned but no amount was found. Add it under "Extras", e.g. "Advance ₹7,000".',
  },
  partyLanguage: { hinglish: '{party} ki bhasha', hindi: '{party} की भाषा', english: "{party}'s language" },
  hearIn: { hinglish: '{lang} mein sunein', hindi: '{lang} में सुनें', english: 'Hear in {lang}' },
  historyHeading: { hinglish: 'Kya-kya hua', hindi: 'क्या-क्या हुआ', english: 'What happened' },
  historyEdit: { hinglish: '{f} haath se badla: {from} → {to}', hindi: '{f} हाथ से बदला: {from} → {to}', english: '{f} changed by hand: {from} → {to}' },
  historyRefused: { hinglish: '{party} ne pehle "Nahi" kaha', hindi: '{party} ने पहले "नहीं" कहा', english: '{party} first said "No"' },
  historyMismatch: { hinglish: '{party} ki baari par kisi aur ki awaaz suni gayi (mana kiya gaya)', hindi: '{party} की बारी पर किसी और की आवाज़ सुनी गई (मना किया गया)', english: "Someone else's voice was heard on the {party}'s turn (refused)" },
  historyUndo: { hinglish: 'Save hone se pehle "Ruko" dabaya gaya', hindi: 'सेव होने से पहले "रुको" दबाया गया', english: '"Wait" was pressed before saving' },
  historyChosenAmount: { hinglish: 'Do rakam mein se {amount} chuna gaya', hindi: 'दो रकम में से {amount} चुना गया', english: '{amount} was chosen from two amounts' },
  moreTime: { hinglish: 'Mujhe zyada samay chahiye (har intezaar dugna)', hindi: 'मुझे ज़्यादा समय चाहिए (हर इंतज़ार दुगना)', english: 'I need more time (every wait doubled)' },
  renewBanner: { hinglish: 'Badlav: yeh samjhauta #{id} ki jagah lega', hindi: 'बदलाव: यह समझौता #{id} की जगह लेगा', english: 'Change: this agreement will replace #{id}' },
  deleteConfirm: { hinglish: 'Pakka hataayein', hindi: 'पक्का हटाएँ', english: 'Yes, delete' },

  // Judge follow-up
  savingNow: { hinglish: 'Save ho raha hai — ab roka nahi ja sakta.', hindi: 'सेव हो रहा है — अब रोका नहीं जा सकता।', english: 'Saving — it can no longer be stopped.' },
  voiceCheckOff: {
    hinglish: 'Is phone par awaaz-pehchaan nahi ho sakti. Dono ki "Haan" record hogi, par kaun bola yeh jaancha nahi jaayega — raseed par yeh saaf likha hoga.',
    hindi: 'इस फ़ोन पर आवाज़-पहचान नहीं हो सकती। दोनों की "हाँ" रिकॉर्ड होगी, पर कौन बोला यह जाँचा नहीं जाएगा — रसीद पर यह साफ़ लिखा होगा।',
    english: 'This phone cannot check voices. Both "yes" answers will be recorded, but who said them will not be checked — the receipt will say so clearly.',
  },
  voiceCheckOffAck: { hinglish: 'Samajh gaye, phir bhi aage badhein', hindi: 'समझ गए, फिर भी आगे बढ़ें', english: 'Understood, continue anyway' },
  voiceNotCheckedBanner: { hinglish: 'Is samjhaute mein awaaz ki jaanch nahi hui thi.', hindi: 'इस समझौते में आवाज़ की जाँच नहीं हुई थी।', english: 'Voices were not checked for this agreement.' },
  errorTitle: { hinglish: 'Kuch gadbad ho gayi', hindi: 'कुछ गड़बड़ हो गई', english: 'Something went wrong' },
  errorBody: { hinglish: 'Yeh screen khul nahi paayi. Aapke samjhaute surakshit hain.', hindi: 'यह स्क्रीन खुल नहीं पाई। आपके समझौते सुरक्षित हैं।', english: 'This screen could not open. Your agreements are safe.' },
  signedBy: { hinglish: 'Phone {key} ne is raseed par sign kiya tha — sign ke baad shartein nahi badli.', hindi: 'फ़ोन {key} ने इस रसीद पर साइन किया था — साइन के बाद शर्तें नहीं बदलीं।', english: 'Phone {key} signed this receipt — the terms have not changed since.' },
  unsignedWarn: {
    hinglish: 'Is raseed par phone ka sign nahi hai. Yeh sirf andar se mel khaati hai, isliye koi bhi ise badal kar bana sakta hai.',
    hindi: 'इस रसीद पर फ़ोन का साइन नहीं है। यह सिर्फ़ अंदर से मेल खाती है, इसलिए कोई भी इसे बदलकर बना सकता है।',
    english: 'This receipt has no phone signature. It is only internally consistent, so anyone could have edited and remade it.',
  },
  signLimit: {
    hinglish: 'Sign batata hai ki raseed kis phone ne banayi, yeh nahi ki phone kiska hai. Apni pehli mili copy ka phone-sign isse milaayein. Ek hi phone ki do alag raseed milein to dono saboot hain.',
    hindi: 'साइन बताता है कि रसीद किस फ़ोन ने बनाई, यह नहीं कि फ़ोन किसका है। अपनी पहली मिली कॉपी का फ़ोन-साइन इससे मिलाएँ। एक ही फ़ोन की दो अलग रसीदें मिलें तो दोनों सबूत हैं।',
    english: 'A signature shows which phone made the receipt, not who owns that phone. Compare it with the phone signature on the copy you got first. Two different receipts signed by the same phone are both evidence.',
  },
  phoneSign: { hinglish: 'Phone sign', hindi: 'फ़ोन साइन', english: 'Phone signature' },
  speechServiceWeb: {
    hinglish: 'Awaaz ko shabdon mein badalne ke liye yeh browser apni speech service (jaise Google ya Apple) use karta hai — awaaz unke server tak ja sakti hai.',
    hindi: 'आवाज़ को शब्दों में बदलने के लिए यह ब्राउज़र अपनी स्पीच सर्विस (जैसे Google या Apple) इस्तेमाल करता है — आवाज़ उनके सर्वर तक जा सकती है।',
    english: 'To turn speech into text, this browser uses its own speech service (such as Google or Apple) — your voice may be sent to their servers.',
  },
  speechServiceNative: {
    hinglish: 'Awaaz ko shabdon mein phone ki apni speech service badalti hai — jahan ho sake phone par hi.',
    hindi: 'आवाज़ को शब्दों में फ़ोन की अपनी स्पीच सर्विस बदलती है — जहाँ हो सके फ़ोन पर ही।',
    english: "Speech is turned into text by the phone's own speech service — on the phone itself where possible.",
  },
  verifyLinkLine: { hinglish: 'Jaanchne ke liye dabayein: {link}', hindi: 'जाँचने के लिए दबाएँ: {link}', english: 'Tap to check: {link}' },
  naturalVoice: { hinglish: 'Asli jaisi Indian awaaz (internet)', hindi: 'असली जैसी भारतीय आवाज़ (इंटरनेट)', english: 'Natural Indian voice (internet)' },
  naturalVoiceNote: {
    hinglish: 'Jo vaakya app bolta hai, woh Sarvam AI ki awaaz se bolne ke liye internet par bheja jaata hai. Recording nahi bheji jaati. Band karne par phone ki apni awaaz use hogi.',
    hindi: 'जो वाक्य ऐप बोलता है, वह Sarvam AI की आवाज़ से बोलने के लिए इंटरनेट पर भेजा जाता है। रिकॉर्डिंग नहीं भेजी जाती। बंद करने पर फ़ोन की अपनी आवाज़ इस्तेमाल होगी।',
    english: "Sentences the app speaks are sent over the internet to be voiced by Sarvam AI. Recordings are never sent. Turn this off to use the phone's own voice.",
  },
  ...LEDGER_T,
} satisfies Record<string, Localized>

export type UiKey = keyof typeof T

export const UI_KEYS = Object.keys(T) as UiKey[]

/** Localised UI copy with simple {placeholder} substitution and {name:one|other} plural choices. */
export function t(key: UiKey, language: Language, vars: Record<string, string | number> = {}): string {
  let text = fillPlurals(LOCALES[language]?.ui[key] ?? localize(T[key] as Localized, language), vars)
  for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value))
  return text
}

/** English version, used as the optional secondary line. */
export function tEnglish(key: UiKey, vars: Record<string, string | number> = {}): string {
  return t(key, 'english', vars)
}
