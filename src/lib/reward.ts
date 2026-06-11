import type { Grade } from '@prisma/client'

export const REWARD_TABLE: Record<Grade, number> = { S: 300000, A: 200000, B: 100000, C: 50000 }

export function rewardAmount(grade: Grade): number {
  return REWARD_TABLE[grade]
}

export function currentPayMonth(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
