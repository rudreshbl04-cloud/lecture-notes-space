import { NextResponse } from 'next/server'
import { SESSION_COOKIE_NAME } from '@/lib/server/auth'
import { checkOriginCsrf } from '@/lib/server/security'

export async function POST(request: Request) {
  if (!checkOriginCsrf(request)) {
    return NextResponse.json({ detail: 'Invalid request origin.' }, { status: 403 })
  }
  const response = NextResponse.json({ ok: true })
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
  return response
}
