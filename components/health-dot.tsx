'use client'

import { useEffect, useState } from 'react'
import { api, USE_MOCK } from '@/lib/api'
import type { Health } from '@/lib/types'

type HealthState = { color: 'loading' | 'good' | 'warning' | 'bad' | 'mock'; label: string; message: string }

export function HealthDot() {
  const [state, setState] = useState<HealthState>({ color: 'loading', label: 'Checking backend', message: 'Checking backend status…' })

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
          setState({ color: 'mock', label: 'Mock mode', message: health.message })
        } else if (health.ok && health.ollama_running && health.model_available) {
          setState({ color: 'good', label: 'Backend ready', message: health.message })
        } else {
          setState({ color: 'warning', label: 'Backend needs attention', message: health.message })
        }
      } catch (error) {
        if (!active || (error instanceof DOMException && error.name === 'AbortError')) return
        setState({ color: 'bad', label: 'Backend unavailable', message: error instanceof Error ? error.message : 'Backend unavailable.' })
      }
    }
    void check()
    const timer = window.setInterval(() => void check(), 30000)
    return () => { active = false; controller?.abort(); window.clearInterval(timer) }
  }, [])

  return (
    <details className="health-popover relative">
      <summary aria-label={state.label} className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-lg px-2.5 text-xs text-muted-foreground hover:bg-secondary [&::-webkit-details-marker]:hidden">
        <span className={`health-dot health-dot-${state.color}`} aria-hidden="true" />
        <span className="hidden sm:inline">{state.label}</span>
      </summary>
      <div role="status" className="absolute right-0 top-12 z-30 w-72 rounded-xl border border-border bg-card p-4 text-sm text-card-foreground shadow-xl">
        <div className="mb-1 flex items-center gap-2 font-semibold"><span className={`health-dot health-dot-${state.color}`} />{state.label}</div>
        <p className="m-0 text-xs leading-relaxed text-muted-foreground">{state.message}</p>
      </div>
    </details>
  )
}
