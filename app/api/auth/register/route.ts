import { NextResponse } from 'next/server'
import { createSessionToken, registerUser, SESSION_COOKIE_NAME, sessionCookieOptions } from '@/lib/server/auth'
import { checkOriginCsrf, checkRateLimit, getClientIp, normalizeEmail, validateEmail, validatePasswordStrength } from '@/lib/server/security'

export async function POST(request: Request) {
  if (!checkOriginCsrf(request)) {
    return NextResponse.json({ detail: 'Invalid request origin.' }, { status: 403 })
  }

  const ip = getClientIp(request)
  const ipLimit = checkRateLimit(`register:${ip}`, 8, 15 * 60 * 1000)
  if (!ipLimit.allowed) {
    return NextResponse.json(
      { detail: 'Too many sign-up attempts. Please wait a few minutes and try again.' },
      { status: 429, headers: { 'Retry-After': String(ipLimit.retryAfterSec) } },
    )
  }

  try {
    const body = (await request.json()) as { name?: unknown; email?: unknown; password?: unknown }
    const name = String(body.name || '').trim().slice(0, 80)
    const email = normalizeEmail(String(body.email || ''))
    const password = String(body.password || '')

    const emailErr = validateEmail(email)
    if (emailErr) return NextResponse.json({ detail: emailErr }, { status: 400 })

    const pwErr = validatePasswordStrength(password)
    if (pwErr) return NextResponse.json({ detail: pwErr }, { status: 400 })

    const user = await registerUser({ name, email, password })
    const token = createSessionToken(user)
    const response = NextResponse.json({ user }, { status: 201 })
    response.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions())
    return response
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not create account.'
    const status = message.includes('already exists') ? 409 : 400
    return NextResponse.json({ detail: message }, { status })
  }
}
