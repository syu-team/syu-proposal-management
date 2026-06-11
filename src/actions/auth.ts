'use server'

import { redirect } from 'next/navigation'
import { prisma } from '@/lib/db'
import { loginSchema } from '@/lib/validation'
import { verifyPassword, createSession, destroySession } from '@/lib/auth'

export type LoginState = { error: string } | null

export async function login(prevState: LoginState, formData: FormData): Promise<LoginState> {
  const raw = {
    employeeNo: formData.get('employeeNo') as string,
    password: formData.get('password') as string,
  }

  const parsed = loginSchema.safeParse(raw)
  if (!parsed.success) {
    return { error: '사번 또는 비밀번호가 올바르지 않습니다.' }
  }

  const { employeeNo, password } = parsed.data

  const user = await prisma.user.findUnique({ where: { employeeNo } })
  if (!user) {
    return { error: '사번 또는 비밀번호가 올바르지 않습니다.' }
  }

  const valid = await verifyPassword(password, user.passwordHash)
  if (!valid) {
    return { error: '사번 또는 비밀번호가 올바르지 않습니다.' }
  }

  await createSession({ id: user.id, role: user.role })
  redirect('/dashboard')
}

export async function logout(): Promise<never> {
  await destroySession()
  redirect('/login')
}
