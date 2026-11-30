import { describe, expect, it } from 'vitest'
import { tradeKey } from './trade'

describe('tradeKey', () => {
  it('recognises dictionary labels in any language and free wording', () => {
    expect(tradeKey('Painting (Putai)')).toBe('painting')
    expect(tradeKey('खाना बनाना (रसोइया)')).toBe('cooking')
    expect(tradeKey('தச்சு வேலை')).toBe('carpentry')
    expect(tradeKey('Safai (Cleaning)')).toBe('cleaning')
    expect(tradeKey('bathroom ka nal theek karna, plumber')).toBe('plumbing')
  })

  it('returns null for unknown work so a generic icon is shown', () => {
    expect(tradeKey('Something else entirely')).toBeNull()
    expect(tradeKey(null)).toBeNull()
  })
})
