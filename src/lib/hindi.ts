const VOWELS: Record<string, string> = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri',
  'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o',
}

const MATRAS: Record<string, string> = {
  'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri',
  'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o',
}

const CONSONANTS: Record<string, string> = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n',
  'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n',
  'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
  'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh',
  'ष': 'sh', 'स': 's', 'ह': 'h', 'ळ': 'l',
  'क़': 'q', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f',
}

const NUKTA_FORMS: Record<string, string> = {
  'क': 'q', 'ख': 'kh', 'ग': 'g', 'ज': 'z', 'ड': 'r', 'ढ': 'rh', 'फ': 'f',
}

const DIGITS: Record<string, string> = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
}

const VIRAMA = '्'
const NUKTA = '़'
const NASALS = new Set(['ं', 'ँ'])
const DEVANAGARI_LETTER = /[ऀ-ॣॱ-ॿ]/

export function hasDevanagari(text: string): boolean {
  return /[ऀ-ॿ]/.test(text)
}

/**
 * Loose Devanagari → Roman transliteration tuned for keyword matching,
 * with word-final schwa deletion ("दिन" → "din", "रुपये" → "rupaye").
 */
export function transliterate(text: string): string {
  const chars = Array.from(text.normalize('NFC'))
  let out = ''
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    if (DIGITS[ch]) {
      out += DIGITS[ch]
    } else if (CONSONANTS[ch]) {
      let base = CONSONANTS[ch]
      let j = i + 1
      if (chars[j] === NUKTA) {
        base = NUKTA_FORMS[ch] ?? base
        j++
      }
      const next = chars[j]
      if (next === VIRAMA) {
        out += base
        i = j
      } else if (next !== undefined && MATRAS[next]) {
        out += base + MATRAS[next]
        i = j
      } else {
        const wordEnds = next === undefined || !DEVANAGARI_LETTER.test(next)
        out += wordEnds ? base : base + 'a'
        i = j - 1
      }
    } else if (VOWELS[ch]) {
      out += VOWELS[ch]
    } else if (NASALS.has(ch)) {
      out += 'n'
    } else if (ch === '।' || ch === '॥') {
      out += '.'
    } else if (ch !== 'ः' && ch !== NUKTA) {
      out += ch
    }
  }
  return out
}

/**
 * Collapses spelling variants so "kaam"/"kam", "paisa"/"paesa", "hazaar"/"hajar",
 * "theek"/"thik" and "chhutti"/"chhuti" compare equal.
 */
export function fold(text: string): string {
  return text
    .replace(/aa+/g, 'a')
    .replace(/ee+|ii+/g, 'i')
    .replace(/oo+|uu+/g, 'u')
    .replace(/ph/g, 'f')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/([bcdgjklmnprstvy])\1/g, '$1')
}

/** Zero digit code points of Indian scripts (and Perso-Arabic for Urdu); each block runs 0–9 consecutively. */
const DIGIT_ZEROS = [0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66, 0x0660, 0x06f0]

/** Converts Bengali, Gurmukhi, Gujarati, Odia, Tamil, Telugu, Kannada, Malayalam and Urdu numerals to 0–9. */
export function normalizeDigits(text: string): string {
  return text.replace(/[०-९০-৯੦-੯૦-૯୦-୯௦-௯౦-౯೦-೯൦-൯٠-٩۰-۹]/g, (ch) => {
    const code = ch.charCodeAt(0)
    const zero = DIGIT_ZEROS.find((z) => code >= z && code <= z + 9) ?? code
    return String(code - zero)
  })
}

/** Lower-cased, transliterated, folded, punctuation-light text used by the parser. */
export function normalizeForParsing(text: string): string {
  return fold(transliterate(normalizeDigits(text)).toLowerCase())
    .replace(/₹\s*/g, ' rs ')
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(/[^\p{L}\p{M}\p{N}\s.]/gu, ' ')
    .replace(/\.(?!\d)/g, ' . ')
    .replace(/\s+/g, ' ')
    .trim()
}

function foldKeys(map: Record<string, number>): Record<string, number> {
  return Object.fromEntries(Object.entries(map).map(([k, v]) => [fold(k), v]))
}

const UNIT_WORDS: Record<string, number> = foldKeys({
  ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, chaar: 4, four: 4,
  paanch: 5, panch: 5, five: 5, chhe: 6, chhah: 6, chheh: 6, six: 6, saat: 7, seven: 7,
  aath: 8, eight: 8, nau: 9, nine: 9, das: 10, dus: 10, ten: 10,
  gyaarah: 11, gyarah: 11, baarah: 12, barah: 12, twelve: 12, terah: 13, chaudah: 14,
  pandrah: 15, pandraah: 15, fifteen: 15, solah: 16, satrah: 17, athaarah: 18, atharah: 18,
  unnees: 19, unnis: 19, bees: 20, twenty: 20, ikkees: 21, ikkis: 21, baees: 22, bais: 22, teis: 23, tees: 30, thirty: 30,
  chaubees: 24, chaubis: 24, pachchees: 25, pachees: 25, pachis: 25, chhabbees: 26, chhabbis: 26, sattaees: 27, sattais: 27,
  atthaees: 28, atthais: 28, untees: 29, untis: 29, paintees: 35, paintis: 35, pachpan: 55, pachhattar: 75,
  atthara: 18, athara: 18, pandra: 15, sola: 16, satra: 17, eleven: 11, thirteen: 13, fourteen: 14, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
  chaalees: 40, chalees: 40, chalis: 40, forty: 40, pachaas: 50, pachas: 50, fifty: 50,
  saath: 60, sixty: 60, sattar: 70, seventy: 70, assi: 80, eighty: 80, nabbe: 90, ninety: 90,
})

const FRACTION_WORDS: Record<string, number> = foldKeys({ dedh: 1.5, derh: 1.5, dhaai: 2.5, dhai: 2.5 })

const MULTIPLIER_WORDS: Record<string, number> = foldKeys({
  sau: 100, so: 100, hundred: 100,
  hazaar: 1000, hajaar: 1000, hazar: 1000, hajar: 1000, thousand: 1000,
  lakh: 100000, laakh: 100000,
})

const MODIFIERS: Record<string, number> = foldKeys({
  saadhe: 0.5, saade: 0.5, saarhe: 0.5, sava: 0.25, sawa: 0.25, paune: -0.25,
})

/** Number words that are also common Hindi/English words and need numeric context. */
const AMBIGUOUS = new Set(['do', 'saath', 'so', 'one', 'char', 'nau', 'ten'].map(fold))

const NUMERIC_CONTEXT = /^(din|dino|dinon|day|days|hafte|hafta|hafton|vik|viks|mahine|mahina|month|months|sal|year|years|ghante|ghanta|rs|rupaye|rupae|rupay|rupaya|rupaiya|rupiya|rupis|rupi|rupe|baje|tarikh|chhuti|chuti|chhutiyan|leaves?|time)$/

export interface NumberToken {
  value: number
  start: number
  end: number
}

interface Word {
  w: string
  start: number
  end: number
}

function tokenize(text: string): Word[] {
  const words: Word[] = []
  for (const m of text.matchAll(/[\p{L}\p{M}\p{N}]+(?:\.\d+)?/gu)) {
    words.push({ w: m[0], start: m.index, end: m.index + m[0].length })
  }
  return words
}

/**
 * Finds numbers written as digits ("800", "8k", "5 hazaar") or words
 * ("aath sau", "dedh hazaar", "saadhe teen hazaar") in normalized text.
 */
export function findNumbers(text: string): NumberToken[] {
  const words = tokenize(text)
  const tokens: NumberToken[] = []
  let i = 0
  while (i < words.length) {
    const digit = /^(\d+(?:\.\d+)?)(k)?$/.exec(words[i].w)
    if (digit) {
      let value = parseFloat(digit[1]) * (digit[2] ? 1000 : 1)
      let end = words[i].end
      let j = i + 1
      while (j < words.length && MULTIPLIER_WORDS[words[j].w] && words[j].w !== 'so') {
        value *= MULTIPLIER_WORDS[words[j].w]
        end = words[j].end
        j++
      }
      tokens.push({ value, start: words[i].start, end })
      i = j
      continue
    }

    let j = i
    const modifier = MODIFIERS[words[j].w] ?? 0
    if (modifier) j++
    const head = words[j]
    if (!head) break

    let current: number | null = null
    if (FRACTION_WORDS[head.w] !== undefined) current = FRACTION_WORDS[head.w]
    else if (UNIT_WORDS[head.w] !== undefined) current = UNIT_WORDS[head.w]
    else if (MULTIPLIER_WORDS[head.w] !== undefined && head.w !== 'so') current = null

    if (current === null && !(MULTIPLIER_WORDS[head.w] !== undefined && head.w !== 'so')) {
      i++
      continue
    }

    let k = j
    let total = 0
    let end = head.end
    if (current === null) {
      current = 1
    } else {
      current += modifier
      k = j + 1
    }
    let sawMultiplier = false
    while (k < words.length) {
      const mult = MULTIPLIER_WORDS[words[k].w]
      if (mult !== undefined) {
        current *= mult
        end = words[k].end
        sawMultiplier = true
        k++
        if (mult >= 1000) {
          total += current
          current = 0
        }
        continue
      }
      const unit = UNIT_WORDS[words[k].w]
      if (unit !== undefined && current === 0 && k + 1 < words.length && MULTIPLIER_WORDS[words[k + 1].w] === 100) {
        current = unit
        k++
        continue
      }
      // "aath sau pachaas" (850), "eight hundred and fifty", "do hazaar paanch sau": tens/units after "sau".
      const afterAnd = words[k].w === 'and' && k + 1 < words.length ? UNIT_WORDS[words[k + 1].w] : undefined
      const tail = unit ?? afterAnd
      if (tail !== undefined && sawMultiplier && current > 0 && current % 100 === 0 && tail < 100 && !(k + 1 < words.length && MULTIPLIER_WORDS[words[k + 1].w] !== undefined && unit !== undefined)) {
        current += tail
        end = words[k + (unit !== undefined ? 0 : 1)].end
        k += unit !== undefined ? 1 : 2
        break
      }
      if (tail !== undefined && sawMultiplier && current === 0 && total > 0 && tail < 100 && !(k + 1 < words.length && MULTIPLIER_WORDS[words[k + 1].w] !== undefined)) {
        current = tail
        end = words[k + (unit !== undefined ? 0 : 1)].end
        k += unit !== undefined ? 1 : 2
        break
      }
      break
    }

    const nextWord = words[k]?.w ?? ''
    if (!sawMultiplier && AMBIGUOUS.has(head.w) && !NUMERIC_CONTEXT.test(nextWord)) {
      i = j + 1
      continue
    }
    tokens.push({ value: total + current, start: words[i].start, end })
    i = Math.max(k, i + 1)
  }
  return tokens
}

export function capitalizeWords(text: string): string {
  return text.replace(/(^|\s)(\p{L})/gu, (_, space: string, c: string) => space + c.toUpperCase())
}
