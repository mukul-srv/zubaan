import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('./voice-calibration.mjs', import.meta.url))
const header = 'at,pair,turn,speaker,genuine,own,other,verdict,enrol_similarity,thresholds,device'
const device = JSON.stringify('private, "device"')
const trial = (i, fields = '1,1,1,-0.1,-0.22,match', pair = 1) =>
  `${new Date(i).toISOString()},${pair},${fields},0.2,min=-0.1;margin=0.12;same=0.2,${device}`
const csv = (...rows) => [header, ...rows].join('\r\n') + '\r\n'

function run(mode, ...exports) {
  const dir = mkdtempSync(join(tmpdir(), 'voice-test-'))
  try {
    const paths = exports.map((text, i) => {
      const file = join(dir, `${i}.csv`)
      writeFileSync(file, text)
      return file
    })
    const result = spawnSync(process.execPath, [cli, ...mode, ...paths], { encoding: 'utf8' })
    assert.doesNotMatch(result.stdout + result.stderr, /private|NaN|Infinity/)
    return result
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

test('exact frozen boundaries, class denominators and short attempts', () => {
  const result = run([], '\uFEFF' + csv(trial(1), trial(2, '2,2,1,0,0,mismatch'),
    trial(3, '1,2,0,0.12,0,match'), trial(4, '1,2,0,,,too-short')))
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /False rejects: 1\/2 \(50.0%\)/)
  assert.match(result.stdout, /False accepts: 1\/1 \(100.0%\)/)
  assert.match(result.stdout, /too short: 1/)
  assert.match(result.stdout, /1 with at least one blocked/)
  assert.match(result.stdout, /Insufficient coverage/)
  assert.doesNotMatch(result.stdout, /candidates/)
})

test('missing classes report n/a, not zero errors', () => {
  const result = run(['--validate'], csv(trial(1, '1,1,1,,,too-short')))
  assert.equal(result.status, 0)
  assert.equal(result.stdout.match(/n\/a/g)?.length, 2)
})

test('bad input fails without a partial report', () => {
  const valid = csv(trial(0))
  for (const bad of ['', header, valid, csv('truncated'), csv(trial(1, '1,2,1,0,0,mismatch')),
    csv(trial(1, '1,1,1,,0,mismatch')), csv(trial(1, '1,1,1,NaN,0,mismatch')),
    csv(trial(1, '1,1,1,2,0,match')), csv(trial(1, '1,1,1,0,0,match')),
    csv(trial(1)).replace('margin=0.12', 'margin=0.1'), csv(trial(1)).replace(device, 'private')]) {
    const result = run(['--validate'], valid, bad)
    assert.equal(result.status, 1)
    assert.equal(result.stdout, '')
    assert.match(result.stderr, /Export 2/)
  }
  assert.equal(run(['--validate']).status, 1)
  assert.equal(run(['--unknown'], valid).status, 1)
})

test('only calibration on enough distinct pair IDs fits a grid', () => {
  const data = pairs => csv(...Array.from({ length: 200 }, (_, i) =>
    trial(i, i % 2 ? '1,2,0,0,0,mismatch' : undefined, 1 + Math.floor(i / 10) % pairs)))
  const sparse = run([], data(1))
  assert.match(sparse.stdout, /Insufficient coverage/)
  assert.doesNotMatch(sparse.stdout, /candidates/)
  const training = run(['--calibrate'], data(20))
  assert.equal(training.status, 0, training.stderr)
  assert.match(training.stdout, /Exploratory candidates/)
  const validation = run(['--validate'], data(20))
  assert.equal(validation.status, 0, validation.stderr)
  assert.match(validation.stdout, /Frozen validation/)
  assert.doesNotMatch(validation.stdout, /candidates|Equal-error|Insufficient coverage/)
})
