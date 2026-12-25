#!/usr/bin/env node
// Settings → Advanced → Voice match test. Use one cumulative CSV per collection session.
// node scripts/voice-calibration.mjs [--calibrate] training.csv [more.csv ...]
// node scripts/voice-calibration.mjs --validate held-out.csv [more.csv ...]
// Reserve separate people for validation before fitting. Exports cannot establish human
// provenance, participant independence or separation between runs. Never tune on validation.
// Invalid or overlapping exports fail the whole run; sparse studies are descriptive only.
import { readFileSync } from 'node:fs'

const header = 'at,pair,turn,speaker,genuine,own,other,verdict,enrol_similarity,thresholds,device'
// Frozen snapshot of signature.ts, not inferred from the data or the search grid.
const frozen = { min: -0.1, margin: 0.12, same: 0.2 }
const tag = `min=${frozen.min};margin=${frozen.margin};same=${frozen.same}`
const accept = (r, { min, margin }) => r.own >= min && r.own - r.other >= margin

function score(text) {
  const n = Number(text)
  if (!/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(text) || Math.abs(n) > 1) throw Error('invalid similarity')
  return n
}

function parse(line) {
  // trialsToCsv uses JSON (not CSV escaping) for the final field only.
  const [at, pair, turn, speaker, genuine, own, other, verdict, enrol, thresholds, ...tail] = line.split(',')
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(at) || new Date(at).toISOString() !== at ||
      !/^[1-9]\d*$/.test(pair) || !Number.isSafeInteger(Number(pair)) ||
      !/^[12]$/.test(turn) || !/^[12]$/.test(speaker) || genuine !== (turn === speaker ? '1' : '0') ||
      typeof JSON.parse(tail.join(',')) !== 'string') throw Error('invalid trial metadata')
  if (thresholds !== tag) throw Error('unexpected threshold snapshot')
  const row = { at, pair, genuine: genuine === '1', enrol: score(enrol), short: verdict === 'too-short' }
  if (row.short) {
    if (own !== '' || other !== '') throw Error('unexpected scores')
  } else {
    row.own = score(own)
    row.other = score(other)
    if (verdict !== (accept(row, frozen) ? 'match' : 'mismatch')) throw Error('inconsistent verdict')
  }
  return row
}

function load(files) {
  const rows = [], seen = new Set(), pairs = new Map()
  for (const [index, file] of files.entries()) {
    const source = `Export ${index + 1}`
    let csv
    try { csv = readFileSync(file, 'utf8') } catch { throw Error(`${source}: cannot read file`) }
    const [head, ...lines] = csv.replace(/^\uFEFF/, '').split(/\r?\n/)
    if (head !== header) throw Error(`${source}: invalid header`)
    if (lines.at(-1) === '') lines.pop()
    if (!lines.length) throw Error(`${source}: no trials`)
    for (const [i, line] of lines.entries()) {
      let row
      // Never echo device data, paths or JSON parser diagnostics.
      try { row = parse(line) } catch {
        throw Error(`${source}, line ${i + 2}: invalid trial (check metadata, scores, verdict and ${tag})`)
      }
      if (seen.has(line)) throw Error(`${source}, line ${i + 2}: duplicate trial; check overlapping exports`)
      seen.add(line)
      const key = `${index}:${row.pair}`
      const pair = pairs.get(key) ?? { genuine: 0, impostor: 0, enrol: new Set() }
      pair.enrol.add(row.enrol)
      if (!row.short) pair[row.genuine ? 'genuine' : 'impostor']++
      pairs.set(key, pair)
      rows.push(row)
    }
  }
  return { rows, pairs: [...pairs.values()] }
}

const fraction = (n, total) => total ? `${n}/${total} (${(100 * n / total).toFixed(1)}%)` : 'n/a (0 scored)'

function report(files, validate) {
  const { rows, pairs } = load(files)
  const genuine = rows.filter(r => !r.short && r.genuine)
  const impostor = rows.filter(r => !r.short && !r.genuine)
  const complete = pairs.filter(p => p.genuine >= 5 && p.impostor >= 5).length
  const blocked = pairs.filter(p => [...p.enrol].some(s => s >= frozen.same)).length
  console.log(validate ? 'Frozen validation (no fitting)' : 'Exploratory calibration (in-sample only)')
  console.log('File-local pair IDs; human provenance and independent participants cannot be verified.')
  console.log(`Attempts: ${rows.length}; scored: ${genuine.length} genuine, ${impostor.length} impostor; too short: ${rows.length - genuine.length - impostor.length}`)
  console.log(`Pairs: ${pairs.length}; ${complete} with ≥5 scored attempts per class; ${blocked} with at least one blocked enrolment`)
  console.log(`Turn-only rates, including blocked enrolments (${tag}):`)
  console.log(`False rejects: ${fraction(genuine.filter(r => !accept(r, frozen)).length, genuine.length)}`)
  console.log(`False accepts: ${fraction(impostor.filter(r => accept(r, frozen)).length, impostor.length)}`)
  if (complete < 20) {
    console.log('Insufficient coverage: aim for ≥20 independent pairs with ≥5 genuine and ≥5 impostor scores each. Descriptive only.')
    return
  }
  if (!validate) fit(genuine, impostor)
}

function fit(genuine, impostor) {
  const grid = []
  for (let i = -30; i <= 60; i += 5) {
    for (let j = 0; j <= 40; j += 2) {
      const candidate = { min: i / 100, margin: j / 100 }
      const frr = genuine.filter(r => !accept(r, candidate)).length / genuine.length
      const far = impostor.filter(r => accept(r, candidate)).length / impostor.length
      if (frr <= 0.15) grid.push({ ...candidate, frr, far })
    }
  }
  const distance = g => Math.abs(g.min - frozen.min) + Math.abs(g.margin - frozen.margin)
  grid.sort((a, b) => a.far - b.far || a.frr - b.frr || distance(a) - distance(b))
  console.log('Exploratory candidates (false rejects ≤15%); requires independent validation:')
  if (!grid.length) console.log('No qualifying candidates.')
  for (const g of grid.slice(0, 8)) console.log(`min ${g.min}, margin ${g.margin}: false rejects ${(100 * g.frr).toFixed(1)}%, false accepts ${(100 * g.far).toFixed(1)}%`)
}

const args = process.argv.slice(2)
const mode = args[0]?.startsWith('--') ? args.shift() : '--calibrate'
try {
  if (!['--validate', '--calibrate'].includes(mode) || !args.length || args.some(a => a.startsWith('-'))) {
    throw Error('Usage: node scripts/voice-calibration.mjs [--calibrate|--validate] export.csv [...]')
  }
  report(args, mode === '--validate')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
