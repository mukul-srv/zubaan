import { describe, expect, it } from 'vitest'
import { hinglishToSpoken } from './spoken'
import { t, UI_KEYS } from './ui'

/**
 * Every Hinglish sentence the app can speak goes to a Hindi voice. After conversion only English words, brand
 * names and sample names may remain in Latin letters (Indian voices read those well); a Hindi word left in Latin
 * ("diya", "baar") is mispronounced, so it must be in the lexicon.
 */
const LATIN_OK = new Set(
  `phone save entry recording copy code pin message ai record backup mic data practice sign use internet settings app cloud
  key file apple tap button try number photo device download intelligence pdf sha entries second screen ramesh sarvam whatsapp
  telegram fingerprint technical list lock browser offline gemini nano speech service menu print scan labour office union lok
  adalat minus home contact xxxxxxxx registered contract digital qr advanced english normal allow chrome safari auto on support
  model ios iphone computer field test csv google server indian sharma ok groq openai llama gpt mini sample zubaan id hinglish
  ecdsa rate amount demo job per day month fixed tts azure hindi kb mb android pakka mukhya payment packet zip recordings hash files checks txt`
    .split(/\s+/)
    .filter(Boolean),
)

describe('Hinglish speech coverage', () => {
  it('leaves no Hindi word in Latin letters in any Hinglish UI sentence', () => {
    const leftovers = new Map<string, string>()
    for (const key of UI_KEYS) {
      const spoken = hinglishToSpoken(t(key, 'hinglish').replace(/\{\w+\}/g, ' '))
      for (const word of spoken.match(/[A-Za-z]{2,}/g) ?? []) {
        if (!LATIN_OK.has(word.toLowerCase())) leftovers.set(word.toLowerCase(), key)
      }
    }
    expect([...leftovers.entries()].map(([w, k]) => `${w} (${k})`)).toEqual([])
  })
})
