'use client'

import Link from 'next/link'
import { BookOpen, Plus } from 'lucide-react'
import { CommandSearch } from '@/components/command-search'
import { HealthDot } from '@/components/health-dot'
import { ThemeToggle } from '@/components/theme-toggle'

export function TopBar() {
  return (
    <header className="topbar">
      <div className="shell topbar-inner">
        <Link href="/" className="wordmark" aria-label="Lecture to Notes home"><span className="wordmark-mark"><BookOpen size={17} aria-hidden="true" /></span><span>lecture<span className="wordmark-light">to</span>notes</span></Link>
        <nav className="primary-nav" aria-label="Main navigation">
          <Link href="/" className="nav-link"><Plus size={15} aria-hidden="true" /><span className="nav-label">New</span></Link>
          <Link href="/library" className="nav-link"><BookOpen size={15} aria-hidden="true" /><span className="nav-label">Library</span></Link>
        </nav>
        <div className="topbar-actions"><CommandSearch /><HealthDot /><ThemeToggle /></div>
      </div>
    </header>
  )
}
