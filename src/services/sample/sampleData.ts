import { sealPact } from '../certificate/seal'
import { buildEntry, type NewEntry } from '../ledger/chain'
import { addDays, dayKey } from '../ledger/derive'
import { deviceKeys, signFingerprint } from '../receipt/signing'
import type { Language, LedgerEntry, PactContract, SealedPact } from '../../types/pact'
import { localize } from '../../i18n/languages'
import { DURATION_LABELS, LEAVE_LABEL, MONTH_DATE_LABEL, ONGOING_LABEL, PERKS, SETTLEMENT_PATTERNS, TRADES, WEEKDAYS } from '../parser/dictionaries'

/** Sample terms written the way the parser would write them in the chosen language. */
function terms(language: Language) {
  const trade = (key: string) => localize(TRADES.find((t) => t.key === key)!.label, language)
  const perk = (key: string) => localize(PERKS.find((p) => p.key === key)!.label, language)
  const days = (n: number, kind: 'day' | 'week') => localize(DURATION_LABELS[kind], language)(String(n), n !== 1)
  return {
    painting: trade('painting'),
    cooking: trade('cooking'),
    carpentry: trade('carpentry'),
    tea: perk('tea'),
    materials: perk('materials'),
    leave: localize(LEAVE_LABEL, language)(4, true, null),
    sixDays: days(6, 'day'),
    twoWeeks: days(2, 'week'),
    ongoing: localize(ONGOING_LABEL, language),
    saturday: localize(WEEKDAYS[5].label, language),
    fifth: localize(MONTH_DATE_LABEL, language)(5),
    onCompletion: localize(SETTLEMENT_PATTERNS[1].label, language),
  }
}

interface SampleSpec {
  contract: Omit<PactContract, 'raw_transcript'>
  transcript: string
  summary: string
  daysAgo: number
  /** Rows as [days ago, entry]. */
  rows: [number, NewEntry][]
}

const party = (name: string, said: string, at: string) => ({ name, heard: `Mera naam ${name} hai, ${said}`, at, clipId: null, clipDigest: null })

/** Confirmations on sample rows say plainly that nobody's voice was checked. */
const sampleConfirm = (p: 'worker' | 'employer') => ({ party: p, method: 'tap' as const, match: 'unavailable' as const, score: null, heard: '', clipId: null, clipDigest: null })

function specs(language: Language): SampleSpec[] {
  const w = terms(language)
  return [
    {
      contract: {
        worker_name: 'Ramesh',
        employer_name: 'Sharma',
        trade: w.painting,
        rate_amount: 800,
        rate_unit: 'per_day',
        duration: w.sixDays,
        perks: [w.tea, w.materials],
        settlement_day: w.saturday,
      },
      transcript:
        'Ramesh bhai, flat ki putai karni hai. Kitna loge? Sau rupaye kam, 900 roz. Nahi 800 roz theek hai. Chalo 800 pakka, 6 din ka kaam. Chai nashta milega, saamaan main dunga. Paisa Shanivar ko.',
      summary: 'Ramesh 6 din Sharma ji ke flat ki putai karega, 800 rupaye roz. Paisa Shanivar ko.',
      daysAgo: 5,
      rows: [
        [5, { kind: 'payment', day: '', amount: 1000, paymentKind: 'advance', source: 'sample', confirmedBy: sampleConfirm('worker') }],
        [4, { kind: 'work', day: '', units: 1, source: 'sample', confirmedBy: sampleConfirm('employer') }],
        [3, { kind: 'work', day: '', units: 1, source: 'sample', confirmedBy: sampleConfirm('employer') }],
        [2, { kind: 'work', day: '', units: 0.5, source: 'sample', confirmedBy: sampleConfirm('employer') }],
        [1, { kind: 'work', day: '', units: 1, source: 'sample', confirmedBy: sampleConfirm('employer') }],
      ],
    },
    {
      contract: {
        worker_name: 'Sunita',
        employer_name: 'Mehra',
        trade: w.cooking,
        rate_amount: 9000,
        rate_unit: 'per_month',
        duration: w.ongoing,
        perks: [w.leave],
        settlement_day: w.fifth,
      },
      transcript:
        'Sunita ji, subah shaam ka khana banana hai. 10000 mahina? 9000 de sakte hain. Theek hai 9000 mahina. Mahine mein 4 chhuti. Paisa har mahine 5 tareekh ko.',
      summary: 'Sunita Mehra parivaar ke liye khana banayengi, 9000 rupaye mahina, har mahine 5 tareekh ko.',
      daysAgo: 40,
      rows: [
        [10, { kind: 'work', day: '', units: 1, source: 'sample', confirmedBy: sampleConfirm('employer'), note: 'Pehla mahina poora' }],
        [9, { kind: 'payment', day: '', amount: 9000, paymentKind: 'wage', source: 'sample', confirmedBy: sampleConfirm('worker') }],
        [3, { kind: 'payment', day: '', amount: 2000, paymentKind: 'advance', source: 'sample', confirmedBy: sampleConfirm('worker') }],
      ],
    },
    {
      contract: {
        worker_name: 'Imran',
        employer_name: 'Gupta',
        trade: w.carpentry,
        rate_amount: 12000,
        rate_unit: 'fixed_job',
        duration: w.twoWeeks,
        perks: [w.materials],
        settlement_day: w.onCompletion,
      },
      transcript:
        'Imran bhai, do almari aur ek bed banana hai. Poore kaam ka 15000. Bahut zyada hai, 12000 final. Theek hai 12000 mein karunga, do hafte lagenge. 4000 advance de dijiye. Baaki kaam khatam hone par.',
      summary: 'Imran do almari aur ek bed banayega, poore kaam ke 12000 rupaye, 4000 advance, baaki kaam khatam hone par.',
      daysAgo: 6,
      rows: [[6, { kind: 'payment', day: '', amount: 4000, paymentKind: 'advance', source: 'sample', confirmedBy: sampleConfirm('worker') }]],
    },
  ]
}

/**
 * Three realistic agreements with a few weeks of hisaab, so the dashboard, statements and "Ask Zubaan" can be
 * tried in seconds. They are sealed and signed like real ones (so every check runs on them) but marked SAMPLE
 * everywhere and removed with one tap. Their consent records say "sample": no one's voice was recorded.
 */
export async function buildSampleData(language: Language, now = new Date()): Promise<{ pacts: SealedPact[]; ledger: Record<string, LedgerEntry[]> }> {
  const keys = await deviceKeys()
  const pacts: SealedPact[] = []
  const ledger: Record<string, LedgerEntry[]> = {}
  const taken = new Set<string>()
  for (const spec of specs(language)) {
    const created = addDays(now, -spec.daysAgo)
    created.setHours(10, 30, 0, 0)
    const at = created.toISOString()
    const contract: PactContract = { ...spec.contract, raw_transcript: spec.transcript }
    const pact = await sealPact({
      contract,
      consent: {
        worker: { method: 'tap', at },
        employer: { method: 'tap', at },
      },
      language,
      source: 'demo',
      parserEngine: 'heuristic',
      recordingId: null,
      audioDigest: null,
      peaks: [],
      insights: { summary: spec.summary, conditions: [], unclear: [] },
      recordingConsent: {
        worker: party(contract.worker_name ?? '', 'sample', at),
        employer: party(contract.employer_name ?? '', 'sample', at),
        keepAudio: false,
        voicesDistinct: null,
      },
      now: created,
      exists: (id) => taken.has(id),
    })
    taken.add(pact.id)
    if (keys) pact.signature = await signFingerprint(keys, pact.fingerprint)
    const chain: LedgerEntry[] = []
    for (const [ago, row] of spec.rows) {
      const when = addDays(now, -ago)
      when.setHours(19, 0, 0, 0)
      chain.push(await buildEntry(pact, chain, { ...row, day: dayKey(when) }, keys, when))
    }
    pacts.push(pact)
    ledger[pact.id] = chain
  }
  return { pacts, ledger }
}
