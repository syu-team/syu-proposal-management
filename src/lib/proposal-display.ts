import type { ProposalStatus, Grade } from '@prisma/client'

export const STATUS_LABEL: Record<ProposalStatus, string> = {
  DRAFT: '임시저장',
  SUBMITTED: '제출',
  UNDER_REVIEW: '심사중',
  ADOPTED: '채택',
  REJECTED: '미채택',
  IN_PROGRESS: '반영진행',
  COMPLETED: '반영완료',
}

export function statusBadgeClass(status: ProposalStatus): string {
  switch (status) {
    case 'DRAFT':
      return 'bg-gray-100 text-gray-700'
    case 'SUBMITTED':
      return 'bg-blue-100 text-blue-700'
    case 'UNDER_REVIEW':
      return 'bg-yellow-100 text-yellow-700'
    case 'ADOPTED':
      return 'bg-green-100 text-green-700'
    case 'REJECTED':
      return 'bg-red-100 text-red-700'
    case 'IN_PROGRESS':
      return 'bg-purple-100 text-purple-700'
    case 'COMPLETED':
      return 'bg-teal-100 text-teal-700'
    default:
      return 'bg-gray-100 text-gray-700'
  }
}

export const GRADE_LABEL: Record<Grade, string> = {
  S: 'S등급',
  A: 'A등급',
  B: 'B등급',
  C: 'C등급',
}
