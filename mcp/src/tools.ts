import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { findAmountConflict, parseHeuristic } from '../../src/services/parser/heuristic'
import { chainHead, verifyChain } from '../../src/services/ledger/chain'
import { schemaErrors } from '../../src/services/understanding/schema'
import type { LedgerEntry } from '../../src/types/pact'

const str = (max: number) => z.string().max(max)

const parseInput = z
  .object({
    transcript: str(20_000).describe('Spoken hiring conversation as text, max 20000 chars.'),
    language: z.enum(['hinglish', 'hindi', 'english']).default('hinglish').describe('Language of the transcript.'),
  })
  .strict()

const confirmation = z
  .object({
    party: z.enum(['worker', 'employer']),
    method: z.enum(['tap', 'voice']),
    match: z.enum(['match', 'mismatch', 'too-short', 'unavailable']),
    score: z.number().nullable(),
    heard: str(500),
    clipId: str(100).nullable(),
    clipDigest: str(200).nullable(),
  })
  .strict()

const entry = z
  .object({
    id: str(100),
    pactId: str(100),
    seq: z.number().int().min(1).max(1_000_000),
    kind: z.enum(['work', 'payment', 'void']),
    at: str(40),
    day: str(20),
    units: z.number().optional(),
    amount: z.number().optional(),
    paymentKind: z.enum(['advance', 'wage']).optional(),
    voids: str(100).optional(),
    note: str(1000).optional(),
    source: z.enum(['voice', 'tap', 'sample']),
    confirmedBy: confirmation.nullable(),
    prevHash: str(128),
    hash: str(128),
    signature: z
      .object({
        alg: z.literal('ES256'),
        keyId: str(20),
        publicKey: z.object({ kty: str(10), crv: str(10), x: str(100), y: str(100) }).strict(),
        value: str(200),
      })
      .strict()
      .optional(),
  })
  .strict()

const verifyInput = z
  .object({
    fingerprint: str(128).describe('Fingerprint (hash) of the sealed agreement the chain starts from.'),
    entries: z.array(entry).max(5000).describe('Ledger rows in order, as stored by the app. Max 5000.'),
  })
  .strict()

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const

const ok = (value: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(value) }] })
const fail = (message: string) => ({ isError: true, content: [{ type: 'text' as const, text: message }] })

/** Never leaks stack traces or paths: only a fixed message reaches the caller. */
async function guarded(run: () => unknown | Promise<unknown>) {
  try {
    return ok(await run())
  } catch {
    return fail('Tool failed on this input.')
  }
}

export function createServer(): McpServer {
  const server = new McpServer({ name: 'zubaan-mcp', version: '0.1.0' })

  server.registerTool(
    'parse_agreement',
    {
      title: 'Parse a hiring agreement',
      description:
        'Extract worker, employer, trade, rate, duration, perks and settlement day from a spoken hiring conversation, using offline rules. Pure; no network or model call.',
      inputSchema: parseInput,
      annotations: READ_ONLY,
    },
    ({ transcript, language }) =>
      guarded(() => {
        const { raw_transcript: _raw, ...fields } = parseHeuristic(transcript, language)
        const conflict = findAmountConflict(transcript, language)
        return {
          ...fields,
          engine: 'rules',
          schema_valid: schemaErrors({ ...fields, summary: null, conditions: [], unclear_points: [] }).length === 0,
          ...(conflict ? { amount_conflict: conflict } : {}),
        }
      }),
  )

  server.registerTool(
    'verify_chain',
    {
      title: 'Verify a ledger chain',
      description:
        'Re-walk a Zubaan ledger from the agreement fingerprint: recompute every row hash, check links, sequence, void targets and embedded ECDSA signatures. Does not prove who signed.',
      inputSchema: verifyInput,
      annotations: READ_ONLY,
    },
    ({ fingerprint, entries }) =>
      guarded(async () => {
        const rows = entries as LedgerEntry[]
        return { ...(await verifyChain(fingerprint, rows)), head: chainHead(fingerprint, rows) }
      }),
  )

  return server
}
