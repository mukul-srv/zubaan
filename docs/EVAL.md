# Parser evaluation

The offline rule parser (`parseHeuristic`) is scored on hand-labelled conversations. CI fails when accuracy drops
below the floors in `src/services/parser/eval/*.test.ts` (`npm test`, and the "Parser accuracy gate" step runs
`npm run eval` and prints the numbers in the job summary).

## Sets

| Set | Items | Role | Gate floor (fields) |
| --- | --- | --- | --- |
| corpus (`corpus.ts`) | 61 | tuning | 97%, wrong amounts 0 |
| tuned (`corpus.tuned*.ts`) | 80 | two former holdouts, read for error analysis | 92% |
| **holdout** (`corpus.holdout.ts`) | 40 | never tuned to | **73%**, wrong amounts ≤ 8 |

Every parser output must also match the interpretation JSON Schema (`INTERPRETATION_SCHEMA`): 40/40, 80/80, 61/61.

## Before and after

| Measure | Before | After |
| --- | --- | --- |
| Tuning corpus, fields | 92.6% | 97.5% |
| Former holdout 1 (analysed, now tuned), fields | 75.3% (7/40 fully right) | 99.1% (37/40) |
| Blind set 2, first score, fields | not measured before | 80.3% (9/40) |
| Blind set 3 (current holdout), first score, fields | not measured before | 73.1% (4/40) |

Read this honestly: the 99.1% is on conversations the fixes were written from. On conversations nobody tuned to the
rule parser scores 73–80%, and the fixes (name roles from the surrounding clause, completion / daily settlement
phrases, experience vs job length, "X se kam nahin" limits, materials) did not lift that. Rules do not generalise to
noisy text in these samples. One desktop model did worse than the rules (below). This does not measure phone or cloud models.

## Safety and release decisions

`npm run eval:compare -- --set holdout` reports aggregate results without sending data to cloud services. Use `--set corpus` for development or `--set challenge` for the synthetic stress test. To replay existing responses, append a local JSON path with `{engine, inputSha256, responses}`. Use the printed input fingerprint and one raw response string or null per input in order. Do not check private responses into Git. An unavailable engine has no accuracy score.

The initial 40-case holdout contained 17 drafts with an asserted wrong wage component or named party. Both wage components were present in 34 cases and correct in 26 of those. Both role fields matched in 16 of 37 cases with at least one named party. Missing values lower coverage or recall. These measures concern drafts, not sealed records; the critical count does not cover wrong payment dates or omitted terms.

The additional challenge contains 18 fictional negotiation scenarios in three languages with ten cast/price variations each. Its initial score was 3,387/4,320 fields, 72/540 exact drafts and 109/540 drafts with a critical error. Variations share wording; they are not 540 independent observations. CI guards these baselines against regressions. Passing is not a release certification.

After the speaker and payment-day changes, the holdout stayed at 234/320 fields, 4/40 exact drafts and 17/40 critical errors. The challenge reached 3,397/4,320 fields, 72/540 exact drafts and 99/540 critical errors.

Real microphone agreements now require a decision on amount, rate unit and payment timing, including on renewal or recovery. The review regression test found no missing field prompts for the 8 wrong wages and 4 wrong settlement assertions on the holdout or the 62 wrong wages on the challenge. This measures whether the software asks, not whether people notice or correct mistakes. Payment timing can still be explicitly deferred.

Proposed release targets: 95% fields, 85% exact drafts, 99% precision on populated wage pairs, 98% role accuracy, 99% clarification of ambiguous critical terms and zero observed critical errors after confirmation. Check coverage alongside precision. Test clarification and final consent on real phones against separately recorded participant intent, not parser output. The current evidence does not establish these targets.

## Voice consistency, not identity

Synthetic speech tests are regression checks only. Use fictional agreements and informed consent. Calibrate on at least 20 pairs, then freeze thresholds and use at least 50 different pairs for validation. Run `node scripts/voice-calibration.mjs --validate held-out.csv` on separate, non-overlapping exports; the command does not fit thresholds or verify participant independence. Report false accepts, false rejects, blocked enrolments and failed attempts by device and noise condition. No human validation results are available yet.

## Schema-constrained output

`INTERPRETATION_SCHEMA` is strict (all keys required, no extra keys). Chrome built-in AI already enforced it
(`responseConstraint`); the OpenAI path now sends it as `json_schema` strict. Groq's model has no strict schema
decoding, so it stays `json_object` and `coerceDraft` checks the shape. The normal eval measures the offline parser only.

### Opt-in desktop comparison

On the same 40 fictional holdout transcripts at `cbaadda`, local Ollama `qwen2.5:7b-instruct` (digest prefix `845dbda0ea48`) scored 39.7% fields after validation and 54.4% after merging with rules. Neither produced an exact draft. They made 21 and 26 critical draft errors respectively, versus 17 for the rules. All 40 responses met the schema. Median request latency was 4.69 seconds and p95 was 9.31 seconds. This is not a reason to switch the production engine.

To reproduce with the model already installed and running locally, set `OLLAMA_HOLDOUT=1` for `npm exec --offline -- vitest run src/services/parser/eval/ollama.test.ts` only. The test sends fictional input to loopback and prints aggregates. Results may differ across hardware, model revisions and parser versions.

## Rules

Never edit an expectation to fit the parser. When a fix is made by reading a holdout failure, move that set to the
tuned sets and write a fresh holdout.
