import { redirect } from 'next/navigation'
import type { Role, User } from '@prisma/client'
import { requireUser } from '@/lib/auth'

export function canAccess(role: Role, allowed: Role[]): boolean {
  return allowed.includes(role)
}

export async function requireRole(roles: Role[]): Promise<User & { department: { id: number; name: string } }> {
  const user = await requireUser()
  if (!canAccess(user.role, roles)) {
    redirect('/dashboard')
  }
  return user
}
