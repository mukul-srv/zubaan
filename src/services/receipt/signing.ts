/**
 * Per-phone receipt signatures (ECDSA P-256, WebCrypto).
 *
 * Each phone creates one key pair on first use. The private key is non-extractable (script cannot read it out)
 * and lives in IndexedDB; the public key travels inside every receipt. Signing the fingerprint means:
 *   - nobody else can edit the terms and recompute a valid receipt (the old unkeyed hash allowed that);
 *   - the phone that made the receipt is identified by a short key id the other party can compare with
 *     the copy they received at the time.
 * Limits (stated in the UI): a signature does not say who owns the phone, and the phone's holder could sign a
 * second, different receipt — but two receipts with the same id, both signed by that phone, are themselves evidence.
 */

import type { ReceiptSignature } from '../../types/pact'

export type { ReceiptSignature }

const ALGO = { name: 'ECDSA', namedCurve: 'P-256' } as const
const SIGN = { name: 'ECDSA', hash: 'SHA-256' } as const

function toB64Url(bytes: ArrayBuffer): string {
  let bin = ''
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromB64Url(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4))
  const out = new Uint8Array(new ArrayBuffer(bin.length))
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/** Short id of a public key: first 8 hex of SHA-256 over its x||y coordinates, grouped. */
export async function keyIdOf(jwk: JsonWebKey): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${jwk.x}.${jwk.y}`))
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}`
}

export async function createKeyPair(): Promise<CryptoKeyPair> {
  // extractable=false applies to the private key; the public key is always exportable.
  return crypto.subtle.generateKey(ALGO, false, ['sign', 'verify'])
}

export async function signFingerprint(keys: CryptoKeyPair, fingerprint: string): Promise<ReceiptSignature> {
  const publicKey = await crypto.subtle.exportKey('jwk', keys.publicKey)
  const sig = await crypto.subtle.sign(SIGN, keys.privateKey, new TextEncoder().encode(fingerprint))
  return {
    alg: 'ES256',
    keyId: await keyIdOf(publicKey),
    publicKey: { kty: publicKey.kty, crv: publicKey.crv, x: publicKey.x, y: publicKey.y },
    value: toB64Url(sig),
  }
}

/** True only if the signature is valid for this fingerprint under the embedded key, and the key id matches it. */
export async function verifySignature(fingerprint: string, signature: ReceiptSignature): Promise<boolean> {
  try {
    if (signature.alg !== 'ES256') return false
    if ((await keyIdOf(signature.publicKey)) !== signature.keyId) return false
    const key = await crypto.subtle.importKey('jwk', { ...signature.publicKey, ext: true }, ALGO, true, ['verify'])
    return await crypto.subtle.verify(SIGN, key, fromB64Url(signature.value), new TextEncoder().encode(fingerprint))
  } catch {
    return false
  }
}

const DB = 'zubaan-keys'
const STORE = 'device'

function idb<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1)
    open.onupgradeneeded = () => open.result.createObjectStore(STORE)
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const tx = open.result.transaction(STORE, mode)
      const req = run(tx.objectStore(STORE))
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
      tx.oncomplete = () => open.result.close()
    }
  })
}

let cached: Promise<CryptoKeyPair | null> | null = null

/** This phone's signing keys, created once. Null when the browser cannot store keys (signing is then skipped). */
export function deviceKeys(): Promise<CryptoKeyPair | null> {
  cached ??= (async () => {
    try {
      const existing = await idb<CryptoKeyPair | undefined>('readonly', (s) => s.get('signing'))
      if (existing?.privateKey && existing.publicKey) return existing
      const keys = await createKeyPair()
      await idb('readwrite', (s) => s.put(keys, 'signing'))
      return keys
    } catch {
      return null
    }
  })()
  return cached
}
