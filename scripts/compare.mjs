#!/usr/bin/env node
// npm run eval:compare -- [--set corpus|challenge|holdout] [replay.json ...]. Each replay: {engine, inputSha256, responses: (string|null)[]} in corpus order.
import { spawnSync } from 'node:child_process'
import { parseArgs } from 'node:util'

const { values, positionals } = parseArgs({ options: { set: { type: 'string', default: 'corpus' } }, allowPositionals: true })
const set = values.set.toUpperCase()
if (!['CORPUS', 'CHALLENGE', 'HOLDOUT'].includes(set)) throw new Error('Expected --set corpus|challenge|holdout')

const run = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', 'src/services/parser/eval/compare.test.ts', '--maxWorkers=1'], {
  stdio: 'inherit', env: { ...process.env, EVAL_SET: set, EVAL_REPLAYS: JSON.stringify(positionals) },
})
process.exitCode = run.status ?? 1
