import { describe, it, expect } from 'vitest'
import { canTransition } from '@/lib/proposal-status'

describe('canTransition', () => {
  it('DRAFT → SUBMITTED is allowed', () => {
    expect(canTransition('DRAFT', 'SUBMITTED')).toBe(true)
  })

  it('SUBMITTED → ADOPTED is not allowed', () => {
    expect(canTransition('SUBMITTED', 'ADOPTED')).toBe(false)
  })

  it('UNDER_REVIEW → ADOPTED is allowed', () => {
    expect(canTransition('UNDER_REVIEW', 'ADOPTED')).toBe(true)
  })

  it('UNDER_REVIEW → REJECTED is allowed', () => {
    expect(canTransition('UNDER_REVIEW', 'REJECTED')).toBe(true)
  })

  it('ADOPTED → IN_PROGRESS is allowed', () => {
    expect(canTransition('ADOPTED', 'IN_PROGRESS')).toBe(true)
  })

  it('IN_PROGRESS → COMPLETED is allowed', () => {
    expect(canTransition('IN_PROGRESS', 'COMPLETED')).toBe(true)
  })

  it('REJECTED → IN_PROGRESS is not allowed', () => {
    expect(canTransition('REJECTED', 'IN_PROGRESS')).toBe(false)
  })
})
