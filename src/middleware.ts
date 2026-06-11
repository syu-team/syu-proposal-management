import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/proposals',
  '/review',
  '/implementation',
  '/rewards',
  '/status',
]

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix))
  if (!isProtected) return NextResponse.next()

  const session = request.cookies.get('session')
  if (!session || !session.value) {
    const loginUrl = new URL('/login', request.url)
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/proposals/:path*',
    '/review/:path*',
    '/implementation/:path*',
    '/rewards/:path*',
    '/status/:path*',
  ],
}
