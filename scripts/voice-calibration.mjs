#!/usr/bin/env node
// Turns Voice-match-test CSV exports (Settings → Advanced → Voice match test) into error rates and threshold
// suggestions for src/services/voice/signature.ts. Usage: node scripts/voice-calibration.mjs export1.csv [more.csv]
import { readFileSync } from 'node:fs'

const files = process.argv.slice(2)
if (files.length === 0) {
  console.error('Usage: node scripts/voice-calibration.mjs <zubaan-voicetest-*.csv> [...]')
  process.exit(1)
}

const rows = []
for (const file of files) {
  const [head, ...lines] = readFileSync(file, 'utf8').trim().split(/\r?\n/)
  const cols = head.split(',')
  for (const line of lines) {
    // The device column is JSON-quoted and may contain commas; it is last, so split the first N-1 fields only.
    const parts = line.split(',')
    const fixed = parts.slice(0, cols.length - 1)
    const r = Object.fromEntries(cols.slice(0, -1).map((c, i) => [c, fixed[i]]))
    r.device = parts.slice(cols.length - 1).join(',')
    r.file = file
    rows.push(r)
  }
}

const scored = rows.filter((r) => r.own !== '' && r.other !== '').map((r) => ({ ...r, own: Number(r.own), other: Number(r.other), genuine: r.genuine === '1' }))
const genuine = scored.filter((r) => r.genuine)
const impostor = scored.filter((r) => !r.genuine)
const tooShort = rows.filter((r) => r.verdict === 'too-short').length
const pairs = new Set(rows.map((r) => `${r.file}#${r.pair}`)).size

console.log(`Attempts: ${rows.length} (${genuine.length} genuine, ${impostor.length} impostor, ${tooShort} too short) across ${pairs} pairs of people`)
if (genuine.length < 20 || impostor.length < 20) {
  console.log('⚠ Too few attempts for reliable thresholds — aim for 20+ pairs, 5 genuine and 5 impostor attempts each (see docs/ux/FIELD_TEST_PROTOCOL.md).')
}

const accept = (r, min, margin) => r.own >= min && r.own - r.other >= margin
const rate = (list, pred) => (list.length ? list.filter(pred).length / list.length : NaN)
const pct = (x) => (Number.isNaN(x) ? '  n/a' : `${(x * 100).toFixed(1).padStart(5)}%`)

const grid = []
for (let min = -0.3; min <= 0.61; min += 0.05) {
  for (let margin = 0; margin <= 0.41; margin += 0.02) {
    const frr = rate(genuine, (r) => !accept(r, min, margin))
    const far = rate(impostor, (r) => accept(r, min, margin))
    grid.push({ min: +min.toFixed(2), margin: +margin.toFixed(2), frr, far })
  }
}

const current = grid.reduce((best, g) => (Math.abs(g.min + 0.1) + Math.abs(g.margin - 0.12) < Math.abs(best.min + 0.1) + Math.abs(best.margin - 0.12) ? g : best))
console.log(`\nCurrent thresholds (min -0.10, margin 0.12): false rejects ${pct(current.frr)}, false accepts ${pct(current.far)}`)

// Consent fraud is worse than asking someone to repeat: prefer the lowest false-accept rate with false rejects ≤ 15%.
const distance = (g) => Math.abs(g.min + 0.1) + Math.abs(g.margin - 0.12)
const usable = grid.filter((g) => g.frr <= 0.15).sort((a, b) => a.far - b.far || a.frr - b.frr || distance(a) - distance(b))
const eer = [...grid].sort((a, b) => Math.abs(a.far - a.frr) - Math.abs(b.far - b.frr))[0]
console.log('\nBest options with false rejects ≤ 15% (lower false accepts first):')
console.log('  min   margin  false-reject  false-accept')
for (const g of usable.slice(0, 8)) console.log(`  ${g.min.toFixed(2).padStart(5)}  ${g.margin.toFixed(2)}    ${pct(g.frr)}       ${pct(g.far)}`)
if (eer) console.log(`\nEqual-error point: min ${eer.min}, margin ${eer.margin} → ${pct(eer.frr)} / ${pct(eer.far)}`)

const enrol = [...new Map(rows.map((r) => [`${r.file}#${r.pair}`, Number(r.enrol_similarity)])).values()].filter(Number.isFinite).sort((a, b) => a - b)
if (enrol.length) {
  const q = (p) => enrol[Math.min(enrol.length - 1, Math.floor(p * enrol.length))]
  console.log(`\nEnrolment similarity of different people: median ${q(0.5).toFixed(2)}, 95th pct ${q(0.95).toFixed(2)}, max ${enrol.at(-1).toFixed(2)}`)
  console.log(`SAME_PERSON_MAX is 0.20; it should sit above the 95th percentile of different people (${q(0.95).toFixed(2)}).`)
}
