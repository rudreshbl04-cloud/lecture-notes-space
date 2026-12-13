import type { Metadata } from 'next'
import { Suspense } from 'react'
import { LoginForm } from '@/components/login-form'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in or create an account to save, edit, and export your lecture notes securely.',
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="shell login-page" />}>
      <LoginForm />
    </Suspense>
  )
}
