import { localize, type Localized } from '../i18n/languages'
import type { Language } from '../types/pact'

export type PresetId = 'painting' | 'cook' | 'carpentry'

export interface DemoPreset {
  id: PresetId
  title: Localized
  subtitle: Localized
  transcripts: Localized
}

export const DEMO_PRESETS: readonly DemoPreset[] = [
  {
    id: 'painting',
    title: { hinglish: '3-Din Painting', hindi: '3-दिन पुताई', english: '3-Day Painting' },
    subtitle: { hinglish: '₹800/din · Shanivar hisaab', hindi: '₹800/दिन · शनिवार हिसाब', english: '₹800/day · paid Saturday' },
    transcripts: {
      hinglish:
        'Namaste bhaiya, mera naam Sharma hai, yeh mera flat hai. Mujhe do kamron ki putai karwani hai. ' +
        'Haan ji, mera naam Ramesh hai, main painter hoon, pandrah saal ka experience hai. Kitne din lagenge? ' +
        'Teen din ka kaam hai sahab. Rate kya loge? Roz ka 900 rupaye. Thoda zyada hai, 700 chalega? ' +
        'Nahi sahab, 800 roz ka final kar dijiye, saath mein chai nashta de dena. Theek hai, 800 rupaye roz pakka. ' +
        'Paint aur saman hamara rahega. Hisaab kab karoge? Shanivar ko poora hisaab kar dunga. Theek hai bhaiya, pakka.',
      hindi:
        'नमस्ते भैया, मेरा नाम शर्मा है, यह मेरा फ्लैट है। मुझे दो कमरों की पुताई करवानी है। ' +
        'हाँ जी, मेरा नाम रमेश है, मैं पेंटर हूँ। कितने दिन लगेंगे? तीन दिन का काम है साहब। ' +
        'रेट क्या लोगे? रोज़ का 900 रुपये। 700 चलेगा? नहीं साहब, 800 रोज़ का फाइनल कर दीजिए, साथ में चाय नाश्ता दे देना। ' +
        'ठीक है, 800 रुपये रोज़ पक्का। पेंट और सामान हमारा रहेगा। हिसाब कब करोगे? शनिवार को पूरा हिसाब कर दूँगा। ठीक है भैया, पक्का।',
      english:
        'Hello, my name is Sharma, this is my flat. I need two rooms painted. Yes sir, my name is Ramesh, I am a painter. ' +
        'How many days will it take? It is three days of work, sir. What is your rate? 900 rupees per day. Will 700 work? ' +
        'No sir, make it 800 per day final, and give tea and breakfast. Okay, 800 rupees per day is confirmed. ' +
        'Paint and material will be ours. When will you settle the payment? I will clear the full payment on Saturday. Okay, done.',
    },
  },
  {
    id: 'cook',
    title: { hinglish: 'Mahine ka Cook', hindi: 'मासिक रसोइया', english: 'Monthly Cook' },
    subtitle: { hinglish: '₹5500/mahina · 1 tareekh', hindi: '₹5500/महीना · 1 तारीख़', english: '₹5500/month · paid on the 1st' },
    transcripts: {
      hinglish:
        'Namaste didi, main Sunita, khana banane ka kaam karti hoon. Accha Sunita, main Mrs. Mehta. ' +
        'Humein subah aur shaam ka khana banwana hai, ghar mein chaar log hain. Mahine ka kitna logi? ' +
        'Mahine ka 6000 rupaye lungi. Paanch hazaar kar lo. Didi, saadhe paanch hazaar final kar lo, mahine mein do chhutti chahiye. ' +
        'Theek hai, 5500 rupaye mahine ka pakka, aur do chhutti bhi milegi. Chai nashta yahin kar lena. ' +
        'Salary har mahine ki 1 tareekh ko milegi. Kal se shuru karo, kaam regular rahega.',
      hindi:
        'नमस्ते दीदी, मैं सुनीता, खाना बनाने का काम करती हूँ। अच्छा सुनीता, मैं मिसेज़ मेहता। ' +
        'हमें सुबह और शाम का खाना बनवाना है, घर में चार लोग हैं। महीने का कितना लोगी? महीने का 6000 रुपये लूँगी। ' +
        '5000 कर लो। दीदी, साढ़े पांच हज़ार फाइनल कर लो, महीने में दो छुट्टी चाहिए। ' +
        'ठीक है, 5500 रुपये महीने का पक्का, और दो छुट्टी भी मिलेगी। चाय नाश्ता यहीं कर लेना। ' +
        'तनख्वाह हर महीने की 1 तारीख को मिलेगी। कल से शुरू करो, काम रेगुलर रहेगा।',
      english:
        'Hello didi, I am Sunita, I do cooking work. Okay Sunita, I am Mrs. Mehta. We need food cooked morning and evening, ' +
        'there are four people at home. How much per month? 6000 rupees per month. Make it five thousand. ' +
        'Didi, make it 5500 final, and I need two leaves a month. Okay, 5500 rupees per month confirmed, and two leaves as well. ' +
        'Have your tea and breakfast here. Salary will be paid on the 1st of every month. Start from tomorrow, the work will be regular.',
    },
  },
  {
    id: 'carpentry',
    title: { hinglish: 'Carpentry Fitting', hindi: 'बढ़ई फिटिंग', english: 'Carpentry Fitting' },
    subtitle: { hinglish: '₹11000 poora kaam · 2 din', hindi: '₹11000 पूरा काम · 2 दिन', english: '₹11000 whole job · 2 days' },
    transcripts: {
      hinglish:
        'Bhaiya, kitchen mein modular cabinet aur ek almari ki fitting karwani hai. Main carpenter hoon, Imran naam hai. ' +
        'Poore kaam ka kitna loge? Lakdi aur plywood aapka rahega, sirf fitting ka poore kaam ka 12000 rupaye lagega. ' +
        'Das hazaar mein karo. Chalo gyarah hazaar fix, kaam do din mein khatam kar dunga. ' +
        'Theek hai, 11000 rupaye poore kaam ka pakka. Kal subah aa jaana.',
      hindi:
        'भैया, किचन में मॉड्यूलर कैबिनेट और एक अलमारी की फिटिंग करवानी है। मैं कारपेंटर हूँ, इमरान नाम है। ' +
        'पूरे काम का कितना लोगे? लकड़ी और प्लाई आपकी रहेगी, सिर्फ फिटिंग का पूरे काम का 12000 रुपये लगेगा। ' +
        '10000 में करो। चलो 11000 फिक्स, काम दो दिन में खत्म कर दूँगा। ठीक है, 11000 रुपये पूरे काम का पक्का। कल सुबह आ जाना।',
      english:
        'Brother, I need modular kitchen cabinets and one wardrobe fitted. I am a carpenter, my name is Imran. ' +
        'How much for the whole job? Wood and plywood will be yours, only the fitting will cost 12000 rupees for the whole job. ' +
        'Do it for 10000. Okay, 11000 fixed, I will finish the work in two days. ' +
        'Okay, 11000 rupees for the whole job confirmed. Come tomorrow morning.',
    },
  },
]

export function findPreset(id: PresetId): DemoPreset {
  const preset = DEMO_PRESETS.find((p) => p.id === id)
  if (!preset) throw new Error(`Unknown preset: ${id}`)
  return preset
}

/** Demo transcripts exist in Hinglish, Hindi and English; other languages replay the Hinglish conversation. */
export function presetTranscript(id: PresetId, language: Language): string {
  const preset = findPreset(id)
  return preset.transcripts[language] ?? preset.transcripts.hinglish
}

export function presetTitle(preset: DemoPreset, language: Language): string {
  return localize(preset.title, language)
}
