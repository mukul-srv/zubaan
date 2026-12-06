import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { CORPUS } from '../../src/services/parser/eval/corpus'
import { buildEntry } from '../../src/services/ledger/chain'
import { createKeyPair } from '../../src/services/receipt/signing'
import type { LedgerEntry } from '../../src/types/pact'
import { createServer } from './tools'

async function connect() {
  const [a, b] = InMemoryTransport.createLinkedPair()
  await createServer().connect(b)
  const client = new Client({ name: 't', version: '0' })
  await client.connect(a)
  return client
}

type Result = { isError?: boolean; content: { text: string }[] }
const call = async (client: Client, name: string, args: Record<string, unknown>) => (await client.callTool({ name, arguments: args })) as Result
const json = (r: Result) => JSON.parse(r.content[0].text)

const pact = { id: 'ZBN-1', fingerprint: 'ab'.repeat(32) }
async function chain(signed: boolean): Promise<LedgerEntry[]> {
  const keys = signed ? await createKeyPair() : null
  const rows: LedgerEntry[] = []
  const base = { day: '2026-12-01', source: 'tap' as const, confirmedBy: null }
  rows.push(await buildEntry(pact, rows, { ...base, kind: 'work', units: 1 }, keys))
  rows.push(await buildEntry(pact, rows, { ...base, kind: 'payment', amount: 500, paymentKind: 'wage' }, keys))
  return rows
}

test('lists exactly two read-only tools', async () => {
  const { tools } = await (await connect()).listTools()
  assert.deepEqual(tools.map((t) => t.name).sort(), ['parse_agreement', 'verify_chain'])
  for (const t of tools) {
    assert.equal(t.annotations?.readOnlyHint, true)
    assert.equal(t.annotations?.openWorldHint, false)
  }
})

test('parse_agreement matches corpus expectations', async () => {
  const client = await connect()
  for (const id of ['h01', 'h02']) {
    const item = CORPUS.find((i) => i.id === id)!
    const out = json(await call(client, 'parse_agreement', { transcript: item.transcript, language: item.language }))
    assert.equal(out.engine, 'rules')
    assert.equal(out.schema_valid, true)
    assert.equal(out.rate_amount, item.expected.rate_amount)
    assert.equal(out.rate_unit, item.expected.rate_unit)
    assert.equal(out.trade, item.expected.trade)
  }
})

test('verify_chain accepts a valid signed chain and reports head', async () => {
  const rows = await chain(true)
  const out = json(await call(await connect(), 'verify_chain', { fingerprint: pact.fingerprint, entries: rows }))
  assert.equal(out.ok, true)
  assert.equal(out.verified, 2)
  assert.equal(out.head, rows[1].hash)
  assert.equal(out.signers.length, 1)
})

test('verify_chain flags a tampered chain', async () => {
  const rows = await chain(false)
  rows[1] = { ...rows[1], amount: 5000 }
  const out = json(await call(await connect(), 'verify_chain', { fingerprint: pact.fingerprint, entries: rows }))
  assert.equal(out.ok, false)
  assert.deepEqual(out.problem, { seq: 2, kind: 'hash' })
})

test('oversize, unknown keys and bad types are rejected as tool errors', async () => {
  const client = await connect()
  const bad = [
    await call(client, 'parse_agreement', { transcript: 'x'.repeat(20_001) }),
    await call(client, 'parse_agreement', { transcript: 'hi', extra: 1 }),
    await call(client, 'parse_agreement', { transcript: 'hi', language: 'bengali' }),
    await call(client, 'verify_chain', { fingerprint: 'a', entries: Array.from({ length: 5001 }, () => ({})) }),
    await call(client, 'verify_chain', { fingerprint: 'a', entries: [], extra: 1 }),
  ]
  for (const r of bad) {
    assert.equal(r.isError, true)
    assert.doesNotMatch(r.content[0].text, /\bat .*\.(ts|js):\d+/)
  }
})
