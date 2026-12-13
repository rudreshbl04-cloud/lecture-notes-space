'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { AuthUser } from '@/lib/types'

type AuthContextValue = {
  user: AuthUser | null
  loading: boolean
  refreshSession: () => Promise<AuthUser | null>
  setUser: (user: AuthUser | null) => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  refreshSession: async () => null,
  setUser: () => undefined,
  signOut: async () => undefined,
})

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/session', { cache: 'no-store' })
      if (!res.ok) {
        setUser(null)
        return null
      }
      const data = (await res.json()) as { user?: AuthUser | null }
      const next = data.user ?? null
      setUser(next)
      return next
    } catch {
      setUser(null)
      return null
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshSession()
  }, [refreshSession])

  const signOut = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } finally {
      setUser(null)
    }
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, refreshSession, setUser, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
