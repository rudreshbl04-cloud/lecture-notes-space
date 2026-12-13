'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { BookOpen, LogIn, LogOut, Plus, User } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/components/auth-provider'
import { CommandSearch } from '@/components/command-search'
import { HealthDot } from '@/components/health-dot'
import { InstallAppButton } from '@/components/install-app-button'
import { ThemeToggle } from '@/components/theme-toggle'

export function TopBar() {
  const pathname = usePathname()
  const router = useRouter()
  const { user, loading, signOut } = useAuth()
  const isNew = pathname === '/'
  const isLibrary = pathname.startsWith('/library') || pathname.startsWith('/lectures')

  const handleSignOut = async () => {
    await signOut()
    toast.success('Signed out')
    router.push('/login')
    router.refresh()
  }

  return (
    <header className="topbar">
      <div className="shell topbar-inner">
        <Link href={user ? '/' : '/login'} className="wordmark" aria-label="Lecture to Notes home">
          <span className="wordmark-mark">
            <BookOpen size={17} aria-hidden="true" />
          </span>
          <span>
            lecture<span className="wordmark-light">to</span>notes
          </span>
        </Link>
        {user && (
          <nav className="primary-nav" aria-label="Main navigation">
            <Link
              href="/"
              className={`nav-link ${isNew ? 'nav-link-active' : ''}`}
              aria-current={isNew ? 'page' : undefined}
            >
              <Plus size={15} aria-hidden="true" />
              <span className="nav-label">New</span>
            </Link>
            <Link
              href="/library"
              className={`nav-link ${isLibrary ? 'nav-link-active' : ''}`}
              aria-current={isLibrary ? 'page' : undefined}
            >
              <BookOpen size={15} aria-hidden="true" />
              <span className="nav-label">Library</span>
            </Link>
          </nav>
        )}
        <div className="topbar-actions">
          {user && <CommandSearch />}
          <InstallAppButton variant="topbar" />
          <HealthDot />
          {!loading &&
            (user ? (
              <div className="user-session-group">
                <span className="user-chip" title={user.email}>
                  <User size={13} aria-hidden="true" />
                  <span className="user-chip-name">{user.name}</span>
                </span>
                <button type="button" className="icon-button" aria-label="Sign out" title="Sign out" onClick={handleSignOut}>
                  <LogOut size={16} aria-hidden="true" />
                </button>
              </div>
            ) : (
              <Link href="/login" className="nav-link auth-nav-link" aria-label="Sign in">
                <LogIn size={14} aria-hidden="true" />
                <span className="auth-nav-label">Sign in</span>
              </Link>
            ))}
          <ThemeToggle />
        </div>
      </div>
    </header>
  )
}
