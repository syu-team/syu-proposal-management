import type { ProposalStatus } from '@prisma/client'

export const ALLOWED: Record<ProposalStatus, ProposalStatus[]> = {
  DRAFT: ['SUBMITTED'],
  SUBMITTED: ['UNDER_REVIEW'],
  UNDER_REVIEW: ['ADOPTED', 'REJECTED'],
  ADOPTED: ['IN_PROGRESS'],
  IN_PROGRESS: ['COMPLETED'],
  COMPLETED: [],
  REJECTED: [],
}

export function canTransition(from: ProposalStatus, to: ProposalStatus): boolean {
  return ALLOWED[from]?.includes(to) ?? false
}
