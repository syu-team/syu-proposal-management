import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { User, Role } from '@prisma/client'
import { prisma } from '@/lib/db'

const COOKIE_NAME = 'session'
const MAX_AGE = 60 * 60 * 24 * 7 // 7 days in seconds

function getSecret(): string {
  const secret = process.env.SESSION_SECRET
  if (!secret) throw new Error('SESSION_SECRET is not set')
  return secret
}

function sign(payload: string): string {
  return crypto.createHmac('sha256', getSecret()).update(payload).digest('base64url')
}

function encode(data: { userId: number; role: Role }): string {
  const payload = Buffer.from(JSON.stringify(data)).toString('base64url')
  const hmac = sign(payload)
  return `${payload}.${hmac}`
}

function decode(value: string): { userId: number; role: Role } | null {
  const parts = value.split('.')
  if (parts.length !== 2) return null
  const [payload, hmac] = parts
  const expected = sign(payload)
  // constant-time comparison
  if (!crypto.timingSafeEqual(Buffer.from(hmac), Buffer.from(expected))) return null
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
  } catch {
    return null
  }
}

export async function hashPassword(pw: string): Promise<string> {
  return bcrypt.hash(pw, 10)
}

export async function verifyPassword(pw: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pw, hash)
}

export async function createSession(user: { id: number; role: Role }): Promise<void> {
  const value = encode({ userId: user.id, role: user.role })
  const cookieStore = await cookies()
  cookieStore.set(COOKIE_NAME, value, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE,
  })
}

export async function getSession(): Promise<{ userId: number; role: Role } | null> {
  const cookieStore = await cookies()
  const cookie = cookieStore.get(COOKIE_NAME)
  if (!cookie) return null
  return decode(cookie.value)
}

export async function getCurrentUser(): Promise<(User & { department: { id: number; name: string } }) | null> {
  const session = await getSession()
  if (!session) return null
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    include: { department: true },
  })
  return user
}

export async function requireUser(): Promise<User & { department: { id: number; name: string } }> {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  return user
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.set(COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })
}
