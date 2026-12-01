/**
 * Hinglish (Hindi written in English letters) is pleasant to read but mispronounced by every voice: an
 * English voice says "pakki" like an English word, and Indian TTS models want Indic words in native script.
 * Before speaking, Hinglish is converted word by word to Devanagari and spoken with a Hindi voice. English words
 * (WhatsApp, PIN, phone…) and unknown names stay in Latin letters, which Indian voices read naturally.
 */

const LEXICON: Record<string, string> = {
  // Words used by the hisaab, Ask and paper copy.
  bahar: 'बाहर', waisi: 'वैसी', banate: 'बनाते', banne: 'बनने', jodi: 'जोड़ी', rakhkar: 'रखकर', chuki: 'चुकी', karega: 'करेगा', jhagda: 'झगड़ा', rahegi: 'रहेगी', kehne: 'कहने', yaad: 'याद', rakhne: 'रखने', karunga: 'करूँगा', chhedein: 'छेड़ें', lete: 'लेते', aapko: 'आपको', sabke: 'सबके', aise: 'ऐसे', poochhna: 'पूछना', poochhega: 'पूछेगा', sunayega: 'सुनाएगा', fayda: 'फ़ायदा', doosre: 'दूसरे', mitaane: 'मिटाने', safar: 'सफ़र', darj: 'दर्ज', kaagaz: 'काग़ज़', ghatnaayein: 'घटनाएँ', ghatna: 'घटना', tooti: 'टूटी', kram: 'क्रम', ghadi: 'घड़ी', peechhe: 'पीछे', vakeel: 'वकील', bhej: 'भेज', kai: 'कई', diya: 'दिया', hi: 'ही', rahe: 'रहे', poochhein: 'पूछें', chal: 'चल', mil: 'मिल', chuka: 'चुका', aadha: 'आधा', aaj: 'आज', kadi: 'कड़ी', muhar: 'मुहर', jaata: 'जाता', milna: 'मिलना', barabar: 'बराबर', jismein: 'जिसमें', baar: 'बार', bol: 'बोल', judi: 'जुड़ी', kul: 'कुल', aakhri: 'आख़िरी', karke: 'करके', jhagde: 'झगड़े', unka: 'उनका', aazma: 'आज़मा', sakein: 'सकें', hat: 'हट', hatayein: 'हटाएँ', upar: 'ऊपर', hata: 'हटा', itna: 'इतना', katega: 'कटेगा', jitna: 'जितना', utna: 'उतना', dete: 'देते', dhyaan: 'ध्यान', ginna: 'गिनना', tabhi: 'तभी', kahin: 'कहीं', bas: 'बस', milne: 'मिलने', akela: 'अकेला', fayde: 'फ़ायदे', daal: 'डाल', lagi: 'लगी', mitegi: 'मिटेगी', uske: 'उसके', iske: 'इसके', toot: 'टूट', ta: 'ता', hatayi: 'हटाई', usse: 'उससे', kagaz: 'काग़ज़', bilkul: 'बिल्कुल', kahi: 'कही', pakshon: 'पक्षों', dastavez: 'दस्तावेज़', tarah: 'तरह', dikhaya: 'दिखाया', faisla: 'फ़ैसला', wahi: 'वही', karte: 'करते', bakaya: 'बकाया', dastakhat: 'दस्तख़त', angootha: 'अँगूठा', chahein: 'चाहें', itni: 'इतनी', badi: 'बड़ी', saka: 'सका', kharab: 'ख़राब', samjhauton: 'समझौतों', baare: 'बारे', poochhiye: 'पूछिए', jawaab: 'जवाब', aata: 'आता', kahan: 'कहाँ', banayein: 'बनाएँ', bata: 'बता', dene: 'देने', sawaal: 'सवाल', chalta: 'चलता', sunna: 'सुनना', samajhna: 'समझना', bolna: 'बोलना', khulega: 'खुलेगा', istemal: 'इस्तेमाल', in: 'इन', aisa: 'ऐसा', vaakya: 'वाक्य', bolta: 'बोलता', bheja: 'भेजा', mitao: 'मिटाओ',
  aa: 'आ', aage: 'आगे', aakhir: 'आख़िर', aam: 'आम', aane: 'आने', aap: 'आप', aapasi: 'आपसी', aapka: 'आपका', aapke: 'आपके',
  aapki: 'आपकी', aapne: 'आपने', aaram: 'आराम', aawaz: 'आवाज़', awaaz: 'आवाज़', aawaaz: 'आवाज़', aaya: 'आया', aaye: 'आए',
  aayenge: 'आएँगे', aayi: 'आई', ab: 'अब', abhi: 'अभी', accha: 'अच्छा', achha: 'अच्छा', adhoora: 'अधूरा', agar: 'अगर',
  agla: 'अगला', alag: 'अलग', almari: 'अलमारी', andar: 'अंदर', ank: 'अंक', ankon: 'अंकों', anumati: 'अनुमति', apna: 'अपना',
  apni: 'अपनी', apne: 'अपने', asli: 'असली', aur: 'और', awaazein: 'आवाज़ें', baad: 'बाद', baaki: 'बाकी', baari: 'बारी',
  baat: 'बात', baatcheet: 'बातचीत', badal: 'बदल', badalne: 'बदलने', badalti: 'बदलती', badh: 'बढ़', badhai: 'बढ़ई',
  badhein: 'बढ़ें', badhiye: 'बढ़िए', badla: 'बदला', badlaav: 'बदलाव', badlav: 'बदलाव', badlein: 'बदलें', badli: 'बदली',
  badliye: 'बदलिए', bagvani: 'बाग़वानी', bahut: 'बहुत', ban: 'बन', bana: 'बना', banana: 'बनाना', banane: 'बनाने',
  banaya: 'बनाया', banayi: 'बनाई', band: 'बंद', banega: 'बनेगा', banwana: 'बनवाना', batata: 'बताता', batati: 'बताती',
  batayein: 'बताएँ', beech: 'बीच', bhaiya: 'भैया', bhar: 'भर', bhara: 'भरा', bharein: 'भरें', bharna: 'भरना',
  bharosa: 'भरोसा', bhasha: 'भाषा', bhejein: 'भेजें', bheji: 'भेजी', bhejiye: 'भेजिए', bhejne: 'भेजने', bhi: 'भी',
  bhool: 'भूल', bijli: 'बिजली', bina: 'बिना', bola: 'बोला', bole: 'बोले', bolein: 'बोलें', boli: 'बोली', boliye: 'बोलिए',
  bolkar: 'बोलकर', bolne: 'बोलने', bolo: 'बोलो', budhvar: 'बुधवार', chaar: 'चार', chahiye: 'चाहिए', chai: 'चाय',
  chala: 'चला', chalana: 'चलाना', chalayein: 'चलाएँ', chalega: 'चलेगा', chalo: 'चलो', chalu: 'चालू',
  chaukidari: 'चौकीदारी', chetavni: 'चेतावनी', chhaap: 'छाप', chhota: 'छोटा', chhupa: 'छुपा', chhupayein: 'छुपाएँ',
  chhutti: 'छुट्टी', chinai: 'चिनाई', chipkaayein: 'चिपकाएँ', chuna: 'चुना', chunein: 'चुनें', chunne: 'चुनने',
  daalein: 'डालें', daali: 'डाली', dabaakar: 'दबाकर', dabaayein: 'दबाएँ', dabaiye: 'दबाइए', dabakar: 'दबाकर',
  dabaya: 'दबाया', dabayein: 'दबाएँ', dar: 'दर', das: 'दस', de: 'दे', dega: 'देगा', dein: 'दें', dekhbhal: 'देखभाल',
  dekhein: 'देखें', dena: 'देना', dheere: 'धीरे', dhoondhein: 'ढूँढें', dhyan: 'ध्यान', didi: 'दीदी', dijiye: 'दीजिए',
  dikhayein: 'दिखाएँ', dikhenge: 'दिखेंगे', din: 'दिन', do: 'दो', dobara: 'दोबारा', dono: 'दोनों', doosri: 'दूसरी',
  dugna: 'दुगना', dunga: 'दूँगा', ek: 'एक', gaadi: 'गाड़ी', gadbad: 'गड़बड़', galat: 'ग़लत', gaya: 'गया', gaye: 'गए',
  gayi: 'गई', gayin: 'गईं', ghar: 'घर', guruvar: 'गुरुवार', gyarah: 'ग्यारह', haal: 'हाल', haan: 'हाँ', han: 'हाँ',
  haath: 'हाथ', hafta: 'हफ़्ता', hafte: 'हफ़्ते', hai: 'है', hain: 'हैं', hamara: 'हमारा', hamesha: 'हमेशा', har: 'हर',
  hataane: 'हटाने', hataayein: 'हटाएँ', hataya: 'हटाया', hataye: 'हटाए', hazaar: 'हज़ार', hisaab: 'हिसाब', ho: 'हो',
  hoga: 'होगा', hogi: 'होगी', hone: 'होने', honge: 'होंगे', hoon: 'हूँ', hota: 'होता', hote: 'होते', hoti: 'होती',
  hua: 'हुआ', hui: 'हुई', humein: 'हमें', inaam: 'इनाम', inhe: 'इन्हें', inmein: 'इनमें', intezaar: 'इंतज़ार', is: 'इस',
  ise: 'इसे', isi: 'इसी', iski: 'इसकी', isliye: 'इसलिए', isme: 'इसमें', isse: 'इससे', ja: 'जा', jaana: 'जाना',
  jaanch: 'जाँच', jaancha: 'जाँचा', jaanchein: 'जाँचें', jaanchi: 'जाँची', jaanchiye: 'जाँचिए', jaanchne: 'जाँचने',
  jaancho: 'जाँचो', jaanchte: 'जाँचते', jaane: 'जाने', jaankari: 'जानकारी', jaari: 'जारी', jaati: 'जाती',
  jaayega: 'जाएगा', jaayegi: 'जाएगी', jaayein: 'जाएँ', jaayenge: 'जाएँगे', jagah: 'जगह', jahan: 'जहाँ', jaise: 'जैसे',
  jaisi: 'जैसी', ji: 'जी', jo: 'जो', jodein: 'जोड़ें', ka: 'का', kaam: 'काम', kab: 'कब', kadam: 'कदम', kaha: 'कहा',
  kahein: 'कहें', kahiye: 'कहिए', kaise: 'कैसे', kal: 'कल', kamron: 'कमरों', kar: 'कर', karein: 'करें',
  karenge: 'करेंगे', karigar: 'कारीगर', karna: 'करना', karne: 'करने', karo: 'करो', karoge: 'करोगे', karta: 'करता',
  karti: 'करती', karwani: 'करवानी', kaun: 'कौन', kaunsi: 'कौन-सी', ke: 'के', kehna: 'कहना', kehte: 'कहते',
  kehti: 'कहती', khaali: 'ख़ाली', khaati: 'खाती', khaatin: 'खातीं', khana: 'खाना', khata: 'खाता', khatam: 'ख़त्म',
  khola: 'खोला', kholein: 'खोलें', khud: 'ख़ुद', khul: 'खुल', khulenge: 'खुलेंगे', ki: 'की', kijiye: 'कीजिए',
  kiraya: 'किराया', kis: 'किस', kisi: 'किसी', kiska: 'किसका', kisne: 'किसने', kitna: 'कितना', kitne: 'कितने',
  kiya: 'किया', ko: 'को', koi: 'कोई', koshish: 'कोशिश', koshishein: 'कोशिशें', kripya: 'कृपया', kuch: 'कुछ', kya: 'क्या',
  laakar: 'लाकर', laayein: 'लाएँ', lag: 'लग', laga: 'लगा', lagaayein: 'लगाएँ', lagatar: 'लगातार', lagega: 'लगेगा',
  lagenge: 'लगेंगे', lagta: 'लगता', lagti: 'लगती', lagu: 'लागू', lakdi: 'लकड़ी', lamba: 'लंबा', le: 'ले', lega: 'लेगा',
  lein: 'लें', lekar: 'लेकर', lena: 'लेना', leta: 'लेता', li: 'ली', likh: 'लिख', likha: 'लिखा', likhawat: 'लिखावट',
  likhein: 'लिखें', likhi: 'लिखी', liye: 'लिए', lo: 'लो', log: 'लोग', loge: 'लोगे', logi: 'लोगी', logon: 'लोगों',
  lungi: 'लूँगी', maanein: 'मानें', maangein: 'माँगें', mahina: 'महीना', mahine: 'महीने', main: 'मैं', maine: 'मैंने',
  mali: 'माली', malik: 'मालिक', mana: 'मना', mangalvar: 'मंगलवार', mazboot: 'मज़बूत', mazdoori: 'मज़दूरी', mein: 'में',
  mel: 'मेल', mera: 'मेरा', meri: 'मेरी', mere: 'मेरे', mila: 'मिला', milaayein: 'मिलाएँ', mile: 'मिले', milega: 'मिलेगा',
  milegi: 'मिलेगी', milein: 'मिलें', mili: 'मिली', milkar: 'मिलकर', mit: 'मिट', mitaa: 'मिटा', mitaayein: 'मिटाएँ',
  muddat: 'मुद्दत', mujhe: 'मुझे', na: 'न', naam: 'नाम', nahi: 'नहीं', nahin: 'नहीं', nal: 'नल', namaste: 'नमस्ते',
  namoona: 'नमूना', nashta: 'नाश्ता', naya: 'नया', naye: 'नए', nayi: 'नई', ne: 'ने', neeche: 'नीचे', nikli: 'निकली',
  nishaan: 'निशान', niyam: 'नियम', paanch: 'पाँच', paas: 'पास', paaya: 'पाया', paayi: 'पाई', padhi: 'पढ़ी',
  padhkar: 'पढ़कर', padhna: 'पढ़ना', paisa: 'पैसा', pakka: 'पक्का', pakki: 'पक्की', pandrah: 'पंद्रह', par: 'पर',
  pe: 'पे', pehchaan: 'पहचान', pehla: 'पहला', pehle: 'पहले', pehli: 'पहली', phir: 'फिर', pichhle: 'पिछले',
  poochhe: 'पूछे', poora: 'पूरा', poore: 'पूरे', poori: 'पूरी', pramaan: 'प्रमाण', purani: 'पुरानी', putai: 'पुताई',
  radd: 'रद्द', raftaar: 'रफ़्तार', raha: 'रहा', rahega: 'रहेगा', rahengi: 'रहेंगी', rahi: 'रही', rakam: 'रकम',
  rakh: 'रख', rakhein: 'रखें', raseed: 'रसीद', ravivar: 'रविवार', rehne: 'रहने', rehti: 'रहती', roka: 'रोका',
  rokein: 'रोकें', rokne: 'रोकने', roz: 'रोज़', rozana: 'रोज़ाना', ruk: 'रुक', ruko: 'रुको', rupaye: 'रुपये',
  rupaiye: 'रुपये', saadhe: 'साढ़े', saaf: 'साफ़', saal: 'साल', saamaan: 'सामान', saman: 'सामान', saar: 'सार',
  saara: 'सारा', saare: 'सारे', saari: 'सारी', saath: 'साथ', sab: 'सब', saboot: 'सबूत', safai: 'सफ़ाई', sahab: 'साहब',
  sahi: 'सही', sake: 'सके', sakta: 'सकता', sakte: 'सकते', sakti: 'सकती', samajh: 'समझ', samajhne: 'समझने',
  samanta: 'समानता', samay: 'समय', samjha: 'समझा', samjhauta: 'समझौता', samjhaute: 'समझौते', samjhega: 'समझेगा',
  sarkari: 'सरकारी', se: 'से', seedhe: 'सीधे', sehmat: 'सहमत', sehmati: 'सहमति', shaam: 'शाम', shabd: 'शब्द',
  shabdon: 'शब्दों', shanivar: 'शनिवार', shart: 'शर्त', shartein: 'शर्तें', sharton: 'शर्तों', shor: 'शोर',
  shukravar: 'शुक्रवार', shuru: 'शुरू', silai: 'सिलाई', sirf: 'सिर्फ़', somvar: 'सोमवार', subah: 'सुबह', sun: 'सुन',
  suna: 'सुना', sunata: 'सुनाता', sunaunga: 'सुनाऊँगा', sunayein: 'सुनाएँ', sune: 'सुने', sunein: 'सुनें', suni: 'सुनी',
  suniye: 'सुनिए', sunne: 'सुनने', sunta: 'सुनता', surakshit: 'सुरक्षित', swagat: 'स्वागत', taaki: 'ताकि', tab: 'तब',
  taiyaar: 'तैयार', tak: 'तक', tareekh: 'तारीख़', tay: 'तय', teen: 'तीन', tez: 'तेज़', tha: 'था', theek: 'ठीक',
  thi: 'थी', thoda: 'थोड़ा', to: 'तो', toh: 'तो', toota: 'टूटा', turant: 'तुरंत', unke: 'उनके', uplabdh: 'उपलब्ध',
  uska: 'उसका', uski: 'उसकी', vyakti: 'व्यक्ति', wala: 'वाला', wale: 'वाले', wapas: 'वापस', woh: 'वह', ya: 'या',
  yahan: 'यहाँ', yahi: 'यही', yahin: 'यहीं', yeh: 'यह', zaroori: 'ज़रूरी', zubaan: 'ज़ुबान', zyada: 'ज़्यादा',
  saat: 'सात', aath: 'आठ', nau: 'नौ', sau: 'सौ', chhe: 'छह', che: 'छह', dedh: 'डेढ़', dhai: 'ढाई',
  sabzi: 'सब्ज़ी', roti: 'रोटी', khaana: 'खाना', rehna: 'रहना', advance: 'एडवांस', haftey: 'हफ़्ते',
}

/** Turns romanised Hinglish into Devanagari for a Hindi voice; English words and names are left as they are. */
export function hinglishToSpoken(text: string): string {
  return text.replace(/[A-Za-z]+/g, (word) => LEXICON[word.toLowerCase()] ?? word)
}

/** Share of words the lexicon knows — used by tests to keep the app's own Hinglish fully covered. */
export function lexiconCoverage(words: string[]): string[] {
  return words.filter((w) => !LEXICON[w.toLowerCase()])
}
