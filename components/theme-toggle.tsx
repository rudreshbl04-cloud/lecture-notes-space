'use client'

import { Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const dark = resolvedTheme === 'dark'
  return (
    <button type="button" className="icon-button" aria-label={mounted ? (dark ? 'Switch to light theme' : 'Switch to dark theme') : 'Toggle theme'} onClick={() => setTheme(dark ? 'light' : 'dark')}>
      {mounted && dark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
    </button>
  )
}
