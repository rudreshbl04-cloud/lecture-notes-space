'use client'

import { useEffect, useState } from 'react'
import { api, USE_MOCK } from '@/lib/api'
import type { Health } from '@/lib/types'

type HealthState = {
  color: 'loading' | 'good' | 'warning' | 'bad' | 'mock'
  label: string
  message: string
  details?: Health
}

export function HealthDot() {
  const [state, setState] = useState<HealthState>({
    color: 'loading',
    label: 'Checking',
    message: 'Checking workspace services…',
  })

  useEffect(() => {
    let active = true
    let controller: AbortController | null = null
    const check = async () => {
      controller?.abort()
      controller = new AbortController()
      try {
        const health: Health = await api.health(controller.signal)
        if (!active) return
        if (USE_MOCK) {
          setState({ color: 'mock', label: 'Demo mode', message: health.message, details: health })
        } else if (health.ok && health.database_connected && health.ai_configured) {
          setState({ color: 'good', label: 'System ready', message: health.message, details: health })
        } else if (health.ok) {
          setState({
            color: health.database_connected ? 'good' : 'warning',
            label: health.database_connected ? 'Connected' : 'Session mode',
            message: health.message,
            details: health,
          })
        } else {
          setState({ color: 'warning', label: 'Needs attention', message: health.message, details: health })
        }
      } catch (error) {
        if (!active || (error instanceof DOMException && error.name === 'AbortError')) return
        setState({
          color: 'bad',
          label: 'Offline',
          message: error instanceof Error ? error.message : 'Service unavailable.',
        })
      }
    }
    void check()
    const timer = window.setInterval(() => void check(), 45000)
    return () => {
      active = false
      controller?.abort()
      window.clearInterval(timer)
    }
  }, [])

  return (
    <details className="health-popover relative">
      <summary
        aria-label={state.label}
        className="health-trigger flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg px-2.5 text-xs text-muted-foreground hover:bg-secondary [&::-webkit-details-marker]:hidden"
      >
        <span className={`health-dot health-dot-${state.color}`} aria-hidden="true" />
        <span className="health-label hidden md:inline whitespace-nowrap">{state.label}</span>
      </summary>
      <div
        role="status"
        className="absolute right-0 top-12 z-30 w-72 rounded-xl border border-border bg-card p-4 text-sm text-card-foreground shadow-xl"
      >
        <div className="mb-1.5 flex items-center gap-2 font-semibold">
          <span className={`health-dot health-dot-${state.color}`} />
          {state.label}
        </div>
        <p className="m-0 text-xs leading-relaxed text-muted-foreground">{state.message}</p>
        {state.details && (
          <dl className="mt-3 grid grid-cols-2 gap-1.5 border-t border-border pt-2.5 text-[11px]">
            <dt className="text-muted-foreground">Storage</dt>
            <dd className="m-0 text-right font-medium">
              {state.details.database_connected ? 'Neon Postgres' : 'Session memory'}
            </dd>
            <dt className="text-muted-foreground">AI Synthesis</dt>
            <dd className="m-0 text-right font-medium">
              {state.details.ai_configured ? 'Active' : 'Structured fallback'}
            </dd>
            <dt className="text-muted-foreground">Audio Bucket</dt>
            <dd className="m-0 text-right font-medium">
              {state.details.storage_configured ? 'S3 Presigned' : 'Direct upload'}
            </dd>
          </dl>
        )}
      </div>
    </details>
  )
}
