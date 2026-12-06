import { localize, type Localized } from './languages'
import type { Language } from '../types/pact'

/** Copy for resuming an unfinished pact and for the step trace. Languages without their own text show English. */
const COPY = {
  ENROLL: { hinglish: 'Shuruaat (sehmati)', hindi: 'शुरुआत (सहमति)', english: 'Getting started' },
  LISTENING: { hinglish: 'Baat record ho rahi thi', hindi: 'बात रिकॉर्ड हो रही थी', english: 'Recording the talk' },
  PARSING: { hinglish: 'Baat samajh rahe the', hindi: 'बात समझ रहे थे', english: 'Understanding the talk' },
  CHECK: { hinglish: 'Shartein jaanch', hindi: 'शर्तें जाँच', english: 'Checking the terms' },
  AGREE: { hinglish: 'Haan bolna baaki', hindi: 'हाँ बोलना बाकी', english: 'Saying yes' },
  SEALING: { hinglish: 'Pakka karna baaki', hindi: 'पक्का करना बाकी', english: 'About to save' },
  restartTitle: { hinglish: 'Recording dobara shuru', hindi: 'रिकॉर्डिंग दोबारा शुरू', english: 'Recording restarted' },
  restartBody: {
    hinglish: 'Mic beech se jaari nahi ho sakta, isliye is step ko dobara shuru kiya gaya hai.',
    hindi: 'माइक बीच से जारी नहीं हो सकता, इसलिए इस चरण को दोबारा शुरू किया गया है।',
    english: 'The mic cannot continue mid-recording, so this step starts again.',
  },
  traceTitle: { hinglish: 'Step ka hisaab (trace)', hindi: 'चरणों का हिसाब (ट्रेस)', english: 'Step trace' },
  traceEmpty: { hinglish: 'Abhi kuch record nahi hua.', hindi: 'अभी कुछ रिकॉर्ड नहीं हुआ।', english: 'Nothing recorded yet.' },
  traceClear: { hinglish: 'Trace mitaa dein', hindi: 'ट्रेस मिटा दें', english: 'Clear trace' },
} satisfies Record<string, Localized>

export function resumeCopy(key: keyof typeof COPY, language: Language): string {
  return localize(COPY[key], language)
}
