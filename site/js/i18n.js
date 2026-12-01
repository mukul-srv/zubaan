/* Stations (languages) and the display lines that re-tune with them.
   Hindi and English are the project's own copy. Hinglish is written in the app's own style.
   Bengali, Marathi and Tamil lines are my translations: marked assumed, awaiting native-speaker review.
   The other nine stations carry their name in their own script and fall back to English with a visible note. */
(function (root) {
  'use strict';
  var Z = root.Z = root.Z || {};

  Z.LANGS = [
    { id: 'hl', name: 'Hinglish', lang: 'hi-Latn', ready: true, assumed: true },
    { id: 'hi', name: 'हिंदी', lang: 'hi', ready: true },
    { id: 'en', name: 'English', lang: 'en', ready: true },
    { id: 'bn', name: 'বাংলা', lang: 'bn', ready: true, assumed: true, en: 'Bengali' },
    { id: 'mr', name: 'मराठी', lang: 'mr', ready: true, assumed: true, en: 'Marathi' },
    { id: 'gu', name: 'ગુજરાતી', lang: 'gu', en: 'Gujarati' },
    { id: 'pa', name: 'ਪੰਜਾਬੀ', lang: 'pa', en: 'Punjabi' },
    { id: 'ta', name: 'தமிழ்', lang: 'ta', ready: true, assumed: true, en: 'Tamil' },
    { id: 'te', name: 'తెలుగు', lang: 'te', en: 'Telugu' },
    { id: 'kn', name: 'ಕನ್ನಡ', lang: 'kn', en: 'Kannada' },
    { id: 'ml', name: 'മലയാളം', lang: 'ml', en: 'Malayalam' },
    { id: 'or', name: 'ଓଡ଼ିଆ', lang: 'or', en: 'Odia' },
    { id: 'ur', name: 'اردو', lang: 'ur', dir: 'rtl', en: 'Urdu' },
    { id: 'as', name: 'অসমীয়া', lang: 'as', en: 'Assamese' }
  ];
  Z.START = 1; /* the preloader stops at Hindi */

  Z.T = {
    hi: { hero: 'ज़ुबान ही समझौता', problem: 'अक्सर सौदा सिर्फ़ ज़ुबानी होता है।', try: 'आज का समझौता', app: 'अंदर की बात', trust: 'रिकॉर्ड पर भरोसा क्यों', get: 'ज़ुबान पाएँ' },
    en: { hero: 'Your word is the agreement.', problem: 'The deal is often only a word.', try: 'Today’s agreement', app: 'Inside the app', trust: 'Why the record can be trusted', get: 'Get Zubaan' },
    hl: { hero: 'Zubaan hi samjhauta.', problem: 'Sauda aksar sirf zubaani hota hai.', try: 'Aaj ka samjhauta', app: 'Andar ki baat', trust: 'Record par bharosa kyun', get: 'Zubaan lijiye' },
    bn: { hero: 'আপনার কথাই চুক্তি।', problem: 'চুক্তি প্রায়ই শুধু মুখের কথা।', try: 'আজকের চুক্তি', app: 'অ্যাপের ভেতরে', trust: 'রেকর্ডে ভরসা কেন', get: 'জুবান পান' },
    mr: { hero: 'तुमचा शब्दच करार.', problem: 'करार अनेकदा फक्त तोंडी असतो.', try: 'आजचा करार', app: 'ॲपच्या आत', trust: 'नोंदीवर विश्वास का', get: 'ज़ुबान मिळवा' },
    ta: { hero: 'உங்கள் சொல்லே ஒப்பந்தம்.', problem: 'ஒப்பந்தம் பெரும்பாலும் வெறும் வாய்மொழியே.', try: 'இன்றைய ஒப்பந்தம்', app: 'செயலியின் உள்ளே', trust: 'பதிவை ஏன் நம்பலாம்', get: 'ஜுபான் பெறுங்கள்' }
  };

  Z.byId = function (id) { for (var i = 0; i < Z.LANGS.length; i++) if (Z.LANGS[i].id === id) return i; return -1; };
})(typeof window !== 'undefined' ? window : globalThis);
