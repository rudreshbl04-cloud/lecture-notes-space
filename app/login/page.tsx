import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { LoginForm } from '@/components/login-form'
import { getSessionUser } from '@/lib/server/auth'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in or create an account to save, edit, and export your private lecture notes.',
}

export default async function LoginPage() {
  const user = await getSessionUser()
  if (user) {
    redirect('/')
  }
  return (
    <Suspense fallback={<main className="shell login-page" />}>
      <LoginForm />
    </Suspense>
  )
}
