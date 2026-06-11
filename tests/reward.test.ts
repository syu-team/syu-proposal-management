import { describe, it, expect } from 'vitest'
import { rewardAmount, currentPayMonth } from '@/lib/reward'

describe('rewardAmount', () => {
  it('Grade S = 300000', () => {
    expect(rewardAmount('S')).toBe(300000)
  })

  it('Grade A = 200000', () => {
    expect(rewardAmount('A')).toBe(200000)
  })

  it('Grade B = 100000', () => {
    expect(rewardAmount('B')).toBe(100000)
  })

  it('Grade C = 50000', () => {
    expect(rewardAmount('C')).toBe(50000)
  })
})

describe('currentPayMonth', () => {
  it('formats as YYYY-MM with zero-padded month', () => {
    // new Date(2026, 2, 5) = March 5, 2026 → '2026-03'
    expect(currentPayMonth(new Date(2026, 2, 5))).toBe('2026-03')
  })

  it('pads single digit months', () => {
    expect(currentPayMonth(new Date(2026, 0, 1))).toBe('2026-01')
  })

  it('handles month 12', () => {
    expect(currentPayMonth(new Date(2025, 11, 31))).toBe('2025-12')
  })
})
