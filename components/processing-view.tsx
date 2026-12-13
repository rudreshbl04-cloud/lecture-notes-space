'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react'
import { PipelineStepper } from '@/components/pipeline-stepper'
import { Waveform } from '@/components/waveform'
import { ApiError, api, USE_MOCK } from '@/lib/api'
import type { Lecture, Status } from '@/lib/types'
import { formatDuration } from '@/lib/utils'

const stageText: Record<Status['stage'], string> = {
  queued: 'Queued for processing',
  checking: 'Checking your audio',
  transcribing: 'Transcribing and structuring speech',
  cleaning: 'Cleaning up the transcript',
  writing_notes: 'Writing organized study notes',
  making_questions: 'Preparing practice questions',
  done: 'Your notes are ready',
  failed: 'Processing stopped',
}

export function ProcessingView({ id }: { id: string }) {
  const router = useRouter()
  const [status, setStatus] = useState<Status | null>(null)
  const [lecture, setLecture] = useState<Lecture | null>(null)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [retrying, setRetrying] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const inFlight = useRef(false)
  const processTriggered = useRef(false)
  const latestStatus = useRef<Status | null>(null)
  const pollTimer = useRef<number | null>(null)
  const completionTimer = useRef<number | null>(null)
  const requestController = useRef<AbortController | null>(null)

  const triggerProcess = useCallback(async () => {
    if (processTriggered.current) return
    processTriggered.current = true
    try {
      const processed = await api.processLecture(id)
      setLecture(processed)
      const next: Status = {
        status: processed.status,
        stage: processed.stage,
        progress: processed.progress,
        error: processed.error,
      }
      setStatus(next)
      latestStatus.current = next
      if (next.status === 'done' && completionTimer.current === null) {
        completionTimer.current = window.setTimeout(() => router.replace(`/lectures/${encodeURIComponent(id)}`), 750)
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Processing failed.')
    }
  }, [id, router])

  const poll = useCallback(async () => {
    if (inFlight.current || latestStatus.current?.status === 'done' || latestStatus.current?.status === 'failed') return
    inFlight.current = true
    const controller = new AbortController()
    requestController.current = controller
    try {
      const [nextStatus, nextLecture] = await Promise.all([
        api.getStatus(id, controller.signal),
        api.getLecture(id, controller.signal),
      ])
      setStatus((previous) =>
        previous && previous.status === 'running' && nextStatus.status === 'running'
          ? { ...nextStatus, progress: Math.max(previous.progress, nextStatus.progress) }
          : nextStatus,
      )
      latestStatus.current = nextStatus
      setLecture(nextLecture)
      setError('')
      if (!USE_MOCK && nextStatus.status === 'running' && !processTriggered.current) {
        void triggerProcess()
      }
      if (nextStatus.status === 'done' || nextStatus.status === 'failed') {
        if (pollTimer.current !== null) {
          window.clearInterval(pollTimer.current)
          pollTimer.current = null
        }
      }
      if (nextStatus.status === 'done' && completionTimer.current === null) {
        completionTimer.current = window.setTimeout(() => router.replace(`/lectures/${encodeURIComponent(id)}`), 750)
      }
    } catch (reason) {
      if (controller.signal.aborted) return
      setError(reason instanceof Error ? reason.message : 'Could not check lecture status.')
      if (reason instanceof ApiError && reason.status === 404) setNotFound(true)
      if (reason instanceof ApiError && reason.status === 404 && pollTimer.current !== null) {
        window.clearInterval(pollTimer.current)
        pollTimer.current = null
      }
    } finally {
      if (requestController.current === controller) requestController.current = null
      inFlight.current = false
    }
  }, [id, router, triggerProcess])

  useEffect(() => {
    void poll()
    pollTimer.current = window.setInterval(() => void poll(), 2000)
    return () => {
      if (pollTimer.current !== null) window.clearInterval(pollTimer.current)
      if (completionTimer.current !== null) window.clearTimeout(completionTimer.current)
      requestController.current?.abort()
    }
  }, [poll])

  useEffect(() => {
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const retry = async () => {
    if (retrying) return
    setRetrying(true)
    setError('')
    latestStatus.current = null
    processTriggered.current = false
    try {
      await api.retryLecture(id)
      setStatus({ status: 'running', stage: 'checking', progress: 0.1, error: null })
      if (pollTimer.current === null) pollTimer.current = window.setInterval(() => void poll(), 2000)
      await poll()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not retry this lecture.')
    } finally {
      setRetrying(false)
    }
  }

  if (notFound) {
    return (
      <main className="shell processing-page">
        <section className="surface missing-lecture">
          <h1 className="serif-heading">Lecture unavailable</h1>
          <p role="alert">{error || 'This lecture could not be found.'}</p>
          <Link href="/library" className="soft-button">
            Back to library
          </Link>
        </section>
      </main>
    )
  }

  const title = lecture?.title ?? 'Your lecture'
  const current = status ?? { status: 'queued' as const, stage: 'queued' as const, progress: 0, error: null }
  const percentage = Math.round(Math.min(1, Math.max(0, current.progress)) * 100)
  const stage = current.stage

  return (
    <main className="shell processing-page">
      <Link href="/library" className="back-link">
        <ArrowLeft size={15} aria-hidden="true" />
        Back to library
      </Link>
      <section className="processing-card surface">
        <div className="processing-topline">
          <span className="eyebrow">Processing lecture</span>
          <span className={`status-badge status-${current.status}`}>
            {current.status === 'running' ? 'In progress' : current.status}
          </span>
        </div>
        <div className="processing-main">
          <div className="processing-title-wrap">
            <h1 className="serif-heading processing-title">{title}</h1>
            <p>{lecture?.subject || 'Lecture notes in progress'}</p>
          </div>
          <div className="progress-number">
            <span className="serif-heading">{percentage}</span>
            <small>%</small>
          </div>
        </div>
        <div
          className="processing-meter"
          role="progressbar"
          aria-label="Processing progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percentage}
        >
          <span style={{ width: `${percentage}%` }} />
        </div>
        <div className="processing-stage">
          <div>
            <span className="status-indicator" aria-hidden="true" />
            <strong aria-live="polite">{stageText[stage]}</strong>
          </div>
          <span>Elapsed {formatDuration(elapsed)}</span>
        </div>
        <PipelineStepper current={stage} />
        <div className="processing-wave">
          <Waveform analyser={null} active={current.status === 'running'} />
        </div>
        {current.status === 'queued' && (
          <div className="processing-message">
            <strong>Waiting in queue.</strong>
            <span>Processing will begin automatically as soon as resources are ready.</span>
          </div>
        )}
        {current.status === 'running' && (
          <p className="processing-estimate">Organizing headings, stressed takeaways, and active-recall questions…</p>
        )}
        {current.status === 'done' && (
          <div className="processing-message success-message">
            <strong>Your notes are ready.</strong>
            <span>Opening your lecture…</span>
            <ArrowRight size={16} aria-hidden="true" />
          </div>
        )}
        {current.status === 'failed' && (
          <div className="processing-error" role="alert">
            <strong>We couldn&apos;t finish automatic audio transcription.</strong>
            <span>{current.error || 'Processing failed. Try again when ready.'}</span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
              <button type="button" className="soft-button primary-button" onClick={retry} disabled={retrying}>
                {retrying ? (
                  'Retrying…'
                ) : (
                  <>
                    <RotateCcw size={14} aria-hidden="true" />
                    Try again
                  </>
                )}
              </button>
              <button
                type="button"
                className="soft-button"
                onClick={async () => {
                  try {
                    await api.updateLecture(id, {
                      notes: `# ${title}\n\n[0 min] Add your lecture notes here…`,
                    })
                    router.replace(`/lectures/${encodeURIComponent(id)}`)
                  } catch {
                    router.replace(`/lectures/${encodeURIComponent(id)}`)
                  }
                }}
              >
                Open editable workspace
              </button>
            </div>
          </div>
        )}
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
      </section>
      <p className="processing-footnote">
        Saved automatically to your study library when complete.
      </p>
    </main>
  )
}
