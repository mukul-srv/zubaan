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
noisy speech-to-text; the model engines are the route to higher unseen accuracy.

## Schema-constrained output

`INTERPRETATION_SCHEMA` is strict (all keys required, no extra keys). Chrome built-in AI already enforced it
(`responseConstraint`); the OpenAI path now sends it as `json_schema` strict. Groq's model has no strict schema
decoding, so it stays `json_object` and `coerceDraft` checks the shape. Model accuracy is not measured here (it needs
keys and a model); the eval measures the offline parser only.

## Rules

Never edit an expectation to fit the parser. When a fix is made by reading a holdout failure, move that set to the
tuned sets and write a fresh holdout.
