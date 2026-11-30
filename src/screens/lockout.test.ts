import { describe, expect, it } from 'vitest'
import { nextLockout } from './LockScreen'

describe('PIN lockout', () => {
  it('allows 4 quick tries, then waits 30 s and doubles each miss, capped', () => {
    expect([1, 2, 3, 4].map(nextLockout)).toEqual([0, 0, 0, 0])
    expect(nextLockout(5)).toBe(30_000)
    expect(nextLockout(6)).toBe(60_000)
    expect(nextLockout(7)).toBe(120_000)
    expect(nextLockout(50)).toBe(30_000 * 64)
  })
})
