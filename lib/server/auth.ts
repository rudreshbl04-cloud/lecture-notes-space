import crypto from 'node:crypto'
import { cookies } from 'next/headers'
import { neon } from '@neondatabase/serverless'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { seedPrivateStarterForUser } from '@/lib/server/store'
import type { AuthUser } from '@/lib/types'

export const SESSION_COOKIE_NAME = 'ltn_session'
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60

type StoredUser = AuthUser & {
  password_hash: string
  created_at: string
}

let memoryUsers: StoredUser[] = []
let usersSchemaPromise: Promise<void> | null = null
let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null

export function isAuthConfigured() {
  return Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.NEON_AUTH_BASE_URL)
}

export function isNeonAuthConfigured() {
  return Boolean(process.env.NEON_AUTH_BASE_URL && process.env.NEON_AUTH_JWKS_URL)
}

function getSql() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL
  if (!url) return null
  return neon(url)
}

function getCookieSecret(): Buffer {
  const raw =
    process.env.AUTH_SECRET ||
    process.env.NEON_AUTH_COOKIE_SECRET ||
    process.env.DATABASE_URL ||
    process.env.NEON_AUTH_BASE_URL ||
    'local-development-session-key'
  return crypto.createHmac('sha256', 'lecture-notes-space-session-v1').update(raw).digest()
}

async function ensureUsersSchema() {
  const sql = getSql()
  if (!sql) return
  if (!usersSchemaPromise) {
    usersSchemaPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          email TEXT UNIQUE NOT NULL,
          name TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `
    })().catch((err) => {
      usersSchemaPromise = null
      throw err
    })
  }
  await usersSchemaPromise
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':')
  if (parts.length !== 2) return false
  const [salt, hexKey] = parts
  if (!salt || !hexKey) return false
  const derived = crypto.scryptSync(password, salt, 64)
  const expected = Buffer.from(hexKey, 'hex')
  if (derived.length !== expected.length) return false
  return crypto.timingSafeEqual(derived, expected)
}

type SessionPayload = {
  sub: string
  email: string
  name: string
  exp: number
  jti: string
}

export function createSessionToken(user: AuthUser): string {
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
    jti: crypto.randomUUID(),
  }
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const sig = crypto.createHmac('sha256', getCookieSecret()).update(encoded).digest('base64url')
  return `${encoded}.${sig}`
}

export function verifySessionToken(token: string | undefined | null): AuthUser | null {
  if (!token || !token.includes('.')) return null
  const [encoded, sig] = token.split('.')
  if (!encoded || !sig) return null
  const expectedSig = crypto.createHmac('sha256', getCookieSecret()).update(encoded).digest('base64url')
  const sigBuf = Buffer.from(sig)
  const expBuf = Buffer.from(expectedSig)
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload
    if (!parsed.sub || !parsed.email || !parsed.exp) return null
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null
    return { id: parsed.sub, email: parsed.email, name: parsed.name || parsed.email.split('@')[0] }
  } catch {
    return null
  }
}

export async function verifyNeonJwt(bearerToken: string): Promise<AuthUser | null> {
  const jwksUrl = process.env.NEON_AUTH_JWKS_URL
  const baseUrl = process.env.NEON_AUTH_BASE_URL
  if (!jwksUrl || !baseUrl) return null
  try {
    if (!cachedJwks) cachedJwks = createRemoteJWKSet(new URL(jwksUrl))
    const { payload } = await jwtVerify(bearerToken, cachedJwks, {
      issuer: new URL(baseUrl).origin,
    })
    if (!payload.sub || typeof payload.email !== 'string') return null
    return {
      id: payload.sub,
      email: payload.email,
      name: typeof payload.name === 'string' ? payload.name : payload.email.split('@')[0],
    }
  } catch {
    return null
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  }
}

export async function getSessionUser(request?: Request): Promise<AuthUser | null> {
  if (request) {
    const authHeader = request.headers.get('authorization')
    if (authHeader?.startsWith('Bearer ')) {
      const jwtUser = await verifyNeonJwt(authHeader.slice(7).trim())
      if (jwtUser) return jwtUser
    }
  }

  try {
    const cookieStore = await cookies()
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value
    return verifySessionToken(token)
  } catch {
    return null
  }
}

async function tryNeonAuthSignUp(name: string, email: string, password: string): Promise<AuthUser | null> {
  const base = process.env.NEON_AUTH_BASE_URL?.replace(/\/$/, '')
  if (!base) return null
  try {
    const res = await fetch(`${base}/sign-up/email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: process.env.NEXT_PUBLIC_SITE_URL || 'https://lecture-notes-space.vercel.app',
      },
      body: JSON.stringify({ name, email, password }),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { user?: { id?: string; email?: string; name?: string } }
    if (data.user?.id && data.user?.email) {
      return {
        id: data.user.id,
        email: data.user.email.toLowerCase(),
        name: data.user.name || name,
      }
    }
    return null
  } catch {
    return null
  }
}

async function tryNeonAuthSignIn(email: string, password: string): Promise<AuthUser | null> {
  const base = process.env.NEON_AUTH_BASE_URL?.replace(/\/$/, '')
  if (!base) return null
  try {
    const res = await fetch(`${base}/sign-in/email`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: process.env.NEXT_PUBLIC_SITE_URL || 'https://lecture-notes-space.vercel.app',
      },
      body: JSON.stringify({ email, password }),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { user?: { id?: string; email?: string; name?: string } }
    if (data.user?.id && data.user?.email) {
      return {
        id: data.user.id,
        email: data.user.email.toLowerCase(),
        name: data.user.name || email.split('@')[0],
      }
    }
    return null
  } catch {
    return null
  }
}

export async function registerUser(input: { name: string; email: string; password: string }): Promise<AuthUser> {
  const cleanEmail = input.email.trim().toLowerCase()
  const cleanName = input.name.trim() || cleanEmail.split('@')[0]
  const sql = getSql()

  if (sql) {
    await ensureUsersSchema()
    const existing = await sql`SELECT id FROM users WHERE email = ${cleanEmail} LIMIT 1`
    if (existing.length > 0) {
      throw new Error('An account with this email already exists.')
    }
    const neonUser = await tryNeonAuthSignUp(cleanName, cleanEmail, input.password)
    const id = neonUser?.id || `usr-${crypto.randomUUID()}`
    const passwordHash = hashPassword(input.password)
    await sql`
      INSERT INTO users (id, email, name, password_hash)
      VALUES (${id}, ${cleanEmail}, ${cleanName}, ${passwordHash})
    `
    await seedPrivateStarterForUser(id).catch(() => undefined)
    return { id, email: cleanEmail, name: cleanName }
  }

  if (memoryUsers.some((u) => u.email === cleanEmail)) {
    throw new Error('An account with this email already exists.')
  }
  const user: StoredUser = {
    id: `usr-${crypto.randomUUID()}`,
    email: cleanEmail,
    name: cleanName,
    password_hash: hashPassword(input.password),
    created_at: new Date().toISOString(),
  }
  memoryUsers = [user, ...memoryUsers]
  await seedPrivateStarterForUser(user.id).catch(() => undefined)
  return { id: user.id, email: user.email, name: user.name }
}

export async function authenticateUser(input: { email: string; password: string }): Promise<AuthUser | null> {
  const cleanEmail = input.email.trim().toLowerCase()
  const sql = getSql()

  if (sql) {
    await ensureUsersSchema()
    const rows = await sql`SELECT id, email, name, password_hash FROM users WHERE email = ${cleanEmail} LIMIT 1`
    const row = rows[0] as { id: string; email: string; name: string; password_hash: string } | undefined
    if (row && verifyPassword(input.password, row.password_hash)) {
      return { id: row.id, email: row.email, name: row.name }
    }
    // If user exists in Neon Auth but wasn't mirrored into local users table yet
    const neonUser = await tryNeonAuthSignIn(cleanEmail, input.password)
    if (neonUser) {
      const passwordHash = hashPassword(input.password)
      await sql`
        INSERT INTO users (id, email, name, password_hash)
        VALUES (${neonUser.id}, ${neonUser.email}, ${neonUser.name}, ${passwordHash})
        ON CONFLICT (email) DO NOTHING
      `
      return neonUser
    }
    return null
  }

  const memUser = memoryUsers.find((u) => u.email === cleanEmail)
  if (!memUser) return null
  if (!verifyPassword(input.password, memUser.password_hash)) return null
  return { id: memUser.id, email: memUser.email, name: memUser.name }
}
