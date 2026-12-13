import { NextResponse } from 'next/server'
import { authenticateUser, createSessionToken, SESSION_COOKIE_NAME, sessionCookieOptions } from '@/lib/server/auth'
import { checkOriginCsrf, checkRateLimit, getClientIp, normalizeEmail, validateEmail } from '@/lib/server/security'

export async function POST(request: Request) {
  if (!checkOriginCsrf(request)) {
    return NextResponse.json({ detail: 'Invalid request origin.' }, { status: 403 })
  }

  const ip = getClientIp(request)
  const ipLimit = checkRateLimit(`login-ip:${ip}`, 15, 15 * 60 * 1000)
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { detail: 'Too many login attempts. Please try again later.' },
      { status: 429, headers: { 'Retry-After': String(ipLimit.retryAfterSec) } },
    )
  }

  try {
    const body = (await request.json()) as { email?: unknown; password?: unknown }
    const email = normalizeEmail(String(body.email || ''))
    const password = String(body.password || '')

    const emailErr = validateEmail(email)
    if (emailErr) return NextResponse.json({ detail: emailErr }, { status: 400 })
    if (!password) return NextResponse.json({ detail: 'Password is required.' }, { status: 400 })

    const emailLimit = checkRateLimit(`login-email:${email}`, 10, 15 * 60 * 1000)
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { detail: 'Too many login attempts for this email. Try again in a few minutes.' },
        { status: 429, headers: { 'Retry-After': String(emailLimit.retryAfterSec) } },
      )
    }

    const user = await authenticateUser({ email, password })
    if (!user) {
      return NextResponse.json({ detail: 'Invalid email or password.' }, { status: 401 })
    }

    const token = createSessionToken(user)
    const response = NextResponse.json({ user })
    response.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions())
    return response
  } catch {
    return NextResponse.json({ detail: 'Sign in failed.' }, { status: 400 })
  }
}
