# zubaan-mcp

Read-only MCP server (stdio) exposing two tools from the Zubaan app. App code is imported from `../src`, not copied.

## Run

```
cd mcp && npm install
npx tsx mcp/src/server.ts          # from the repo root
```

Claude Code:

```
claude mcp add zubaan -- npx tsx <path>/mcp/src/server.ts
```

Tests: `cd mcp && npm test`.

## Tools

### parse_agreement

Input (unknown keys rejected):

- `transcript` string, max 20000 chars (required)
- `language` `"hinglish" | "hindi" | "english"`, default `"hinglish"`

Output JSON: `worker_name`, `employer_name`, `trade`, `rate_amount`, `rate_unit` (`per_day | per_month | fixed_job`), `duration`, `perks[]`, `settlement_day`, `engine: "rules"`, `schema_valid`, and `amount_conflict` (`[{value, quote}]`, only when several amounts were each agreed). Offline rule parser; fields it cannot find are `null`.

### verify_chain

Input (unknown keys rejected):

- `fingerprint` string: the sealed agreement's fingerprint
- `entries` array of ledger rows (max 5000), the app's `LedgerEntry` shape: `id, pactId, seq, kind, at, day, units?, amount?, paymentKind?, voids?, note?, source, confirmedBy, prevHash, hash, signature?`

Output: `{ ok, verified, problem: {seq, kind} | null, signers[], unsigned, clockBack[], head }`. `problem.kind` is one of `order | link | hash | signature | void-target`. `head` is the last row's hash (or the fingerprint if there are no rows).

Verified: sequence numbers run 1..n; each row's `prevHash` equals the previous hash (first row: the fingerprint); each hash recomputes from the row's fields; each present signature is a valid ECDSA P-256 signature over the row hash under the public key embedded in that row, and `keyId` matches that key; each `void` row points at an earlier row. Rows dated earlier than the row before them are listed in `clockBack`.

Not verified:

- That `fingerprint` belongs to the real agreement. The chain only proves rows follow the fingerprint you pass.
- Who owns a signing key. The key travels inside each row, so a signature proves the row is unchanged since that key signed it, not whose phone it was.
- Unsigned rows pass (counted in `unsigned`).
- Truncation at the end, unless you compare `head` with an externally kept copy.
- Whether amounts and units make sense.

Example calls:

```json
{ "name": "parse_agreement", "arguments": { "transcript": "...roz ka hazaar rupaye... pakka...", "language": "hinglish" } }
{ "name": "verify_chain", "arguments": { "fingerprint": "ab12...", "entries": [ { "id": "ZBN-1-001", "seq": 1, "...": "..." } ] } }
```

## Why it is safe to give an agent

- Both tools carry `readOnlyHint: true` and `openWorldHint: false`; nothing is written or sent anywhere.
- The code uses no filesystem, network, environment or process APIs. It only computes on its arguments (SHA-256 and signature checks via WebCrypto).
- Input is strict zod: unknown keys are rejected, strings and arrays are length-capped (20000 chars, 5000 rows).
- Failures return an MCP tool error (validation text or a fixed message); no stack traces or paths.
- Output is plain JSON built from the input only.
