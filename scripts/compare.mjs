#!/usr/bin/env node
// npm run eval:compare -- [replay.json ...]. Each replay: {engine, inputSha256, responses: (string|null)[]} in corpus order.
import { spawnSync } from 'node:child_process'

const run = spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', 'run', 'src/services/parser/eval/compare.test.ts', '--maxWorkers=1'], {
  stdio: 'inherit', env: { ...process.env, EVAL_REPLAYS: JSON.stringify(process.argv.slice(2)) },
})
process.exitCode = run.status ?? 1
