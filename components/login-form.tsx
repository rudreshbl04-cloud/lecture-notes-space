'use client'

import { useState, type FormEvent } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Check, LoaderCircle, Lock, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/components/auth-provider'
import { InstallAppButton } from '@/components/install-app-button'
import type { AuthUser } from '@/lib/types'

export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { setUser, refreshSession } = useAuth()

  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const hasLength = password.length >= 8
  const hasLetter = /[a-zA-Z]/.test(password)
  const hasNumber = /[0-9]/.test(password)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    setError('')
    setBusy(true)

    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register'
      const payload = mode === 'login' ? { email, password } : { name, email, password }
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = (await response.json().catch(() => ({}))) as { user?: AuthUser; detail?: string }
      if (!response.ok || !data.user) {
        setError(data.detail || 'Authentication failed. Check your credentials and try again.')
        setBusy(false)
        return
      }
      setUser(data.user)
      await refreshSession()
      toast.success(mode === 'login' ? `Welcome back, ${data.user.name}` : 'Account created')
      const nextParam = searchParams.get('next') || '/'
      const safeNext = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/'
      router.push(safeNext)
      router.refresh()
    } catch {
      setError('Could not connect to authentication service. Try again.')
      setBusy(false)
    }
  }

  return (
    <main className="shell login-page">
      <section className="surface login-card" aria-label="Account authentication">
        <div className="login-header">
          <span className="login-icon">
            <Lock size={20} aria-hidden="true" />
          </span>
          <span className="eyebrow">{mode === 'login' ? 'Member access' : 'Create workspace'}</span>
          <h1 className="serif-heading">{mode === 'login' ? 'Sign in to Lecture to Notes' : 'Create your study account'}</h1>
          <p>Save lectures to your private library, edit notes, and export formatted PDFs.</p>
        </div>

        <div className="mode-switch auth-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'mode-active' : ''}
            onClick={() => {
              setMode('login')
              setError('')
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={mode === 'register' ? 'mode-active' : ''}
            onClick={() => {
              setMode('register')
              setError('')
            }}
          >
            Create account
          </button>
        </div>

        <form onSubmit={submit} className="login-form" noValidate>
          {mode === 'register' && (
            <label className="form-field">
              <span>Full name</span>
              <input
                className="input-control"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rudresh"
                maxLength={80}
                required
              />
            </label>
          )}
          <label className="form-field">
            <span>Email address</span>
            <input
              className="input-control"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@university.edu"
              maxLength={254}
              required
            />
          </label>
          <label className="form-field">
            <span>Password</span>
            <input
              className="input-control"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'login' ? 'Enter your password' : 'At least 8 chars with letter & number'}
              maxLength={128}
              required
            />
          </label>

          {mode === 'register' && (
            <ul className="pw-checklist" aria-label="Password strength requirements">
              <li className={hasLength ? 'pw-ok' : ''}>
                <Check size={12} aria-hidden="true" />
                8+ characters
              </li>
              <li className={hasLetter ? 'pw-ok' : ''}>
                <Check size={12} aria-hidden="true" />
                One letter
              </li>
              <li className={hasNumber ? 'pw-ok' : ''}>
                <Check size={12} aria-hidden="true" />
                One number
              </li>
            </ul>
          )}

          {error && (
            <p className="inline-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="soft-button primary-button login-submit" disabled={busy}>
            {busy ? (
              <>
                <LoaderCircle size={16} className="spin" aria-hidden="true" />
                {mode === 'login' ? 'Signing in…' : 'Creating account…'}
              </>
            ) : mode === 'login' ? (
              'Sign in →'
            ) : (
              'Create account →'
            )}
          </button>
        </form>

        <div className="security-note">
          <ShieldCheck size={15} aria-hidden="true" />
          <span>Protected with salted scrypt hashing, HttpOnly signed sessions, CSRF origin checks, and rate limiting. All lectures are private to your account email.</span>
        </div>
        <div className="login-install-wrap">
          <InstallAppButton variant="banner" />
        </div>
      </section>
    </main>
  )
}
