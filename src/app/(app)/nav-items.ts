import type { Role } from '@prisma/client'

export interface NavItem {
  href: string
  label: string
  roles: Role[]
}

export const NAV_ITEMS: NavItem[] = [
  { href: '/dashboard', label: '대시보드', roles: ['PROPOSER', 'REVIEWER', 'ADMIN'] },
  { href: '/proposals/new', label: '제안등록', roles: ['PROPOSER', 'ADMIN'] },
  { href: '/proposals', label: '제안목록', roles: ['PROPOSER', 'REVIEWER', 'ADMIN'] },
  { href: '/review', label: '심사', roles: ['REVIEWER', 'ADMIN'] },
  { href: '/rewards', label: '포상금', roles: ['ADMIN'] },
  { href: '/status', label: '진행현황', roles: ['PROPOSER', 'REVIEWER', 'ADMIN'] },
]

export const ROLE_LABELS: Record<Role, string> = {
  PROPOSER: '제안자',
  REVIEWER: '심사자',
  ADMIN: '관리자',
}
