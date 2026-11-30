#!/usr/bin/env node
// Runs the rule-parser accuracy evaluation and writes docs/eval/parser-results.md and docs/eval/holdout-results.md (works on Windows and Unix).
import { spawnSync } from 'node:child_process'

const result = spawnSync('npx vitest run src/services/parser/eval', {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, WRITE_EVAL: '1' },
})
process.exit(result.status ?? 1)
