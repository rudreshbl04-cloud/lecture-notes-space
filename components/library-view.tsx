'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, BookOpen, Search, X } from 'lucide-react'
import { LectureCard } from '@/components/lecture-card'
import { api } from '@/lib/api'
import type { LectureStatus, LectureSummary } from '@/lib/types'

type StatusFilter = 'all' | LectureStatus
type SortOrder = 'newest' | 'oldest' | 'title' | 'duration'

export function LibraryView() {
  const [lectures, setLectures] = useState<LectureSummary[]>([])
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [subjectFilter, setSubjectFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<SortOrder>('newest')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)
  const timer = useRef<number | null>(null)
  const requestController = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    requestController.current = controller
    void api
      .listLectures('', controller.signal)
      .then((items) => {
        setLectures(items)
        setError('')
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Could not load your library.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => {
      controller.abort()
      if (timer.current !== null) window.clearTimeout(timer.current)
    }
  }, [])

  const search = (value: string) => {
    setQuery(value)
    requestController.current?.abort()
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const controller = new AbortController()
      requestController.current = controller
      setLoading(true)
      setSearched(Boolean(value.trim()))
      void api
        .listLectures(value, controller.signal)
        .then((items) => {
          setLectures(items)
          setError('')
        })
        .catch((reason: unknown) => {
          if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Search failed.')
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false)
        })
    }, 250)
  }

  const clear = () => {
    setQuery('')
    setStatusFilter('all')
    setSubjectFilter('all')
    setSearched(false)
    requestController.current?.abort()
    if (timer.current !== null) window.clearTimeout(timer.current)
    const controller = new AbortController()
    requestController.current = controller
    setLoading(true)
    void api
      .listLectures('', controller.signal)
      .then((items) => {
        setLectures(items)
        setError('')
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Could not load your library.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
  }

  const subjects = useMemo(
    () => Array.from(new Set(lectures.map((item) => item.subject || 'General Studies'))).sort((a, b) => a.localeCompare(b)),
    [lectures],
  )

  const filtered = useMemo(() => {
    const items = lectures.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false
      if (subjectFilter !== 'all' && (item.subject || 'General Studies') !== subjectFilter) return false
      return true
    })
    return [...items].sort((a, b) => {
      if (sortBy === 'oldest') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      if (sortBy === 'title') return a.title.localeCompare(b.title)
      if (sortBy === 'duration') return b.duration - a.duration
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })
  }, [lectures, sortBy, statusFilter, subjectFilter])

  const hasActiveFilter = Boolean(query.trim() || statusFilter !== 'all' || subjectFilter !== 'all')

  return (
    <main className="shell library-page">
      <header className="library-header">
        <div>
          <span className="eyebrow">Your study archive</span>
          <h1 className="serif-heading">Library</h1>
          <p>Every lecture, searchable and ready to review.</p>
        </div>
        <Link href="/" className="soft-button primary-button">
          New lecture <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </header>

      <div className="library-tools">
        <label className="library-search">
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">Search your library</span>
          <input value={query} onChange={(event) => search(event.target.value)} placeholder="Search lectures or subjects" />
          {query && (
            <button type="button" aria-label="Clear search" onClick={() => search('')}>
              <X size={15} aria-hidden="true" />
            </button>
          )}
          <kbd className="kbd-inline">⌘ K</kbd>
        </label>

        <div className="library-filters">
          <select
            aria-label="Filter by subject"
            className="filter-select"
            value={subjectFilter}
            onChange={(event) => setSubjectFilter(event.target.value)}
          >
            <option value="all">All subjects</option>
            {subjects.map((subject) => (
              <option key={subject} value={subject}>
                {subject}
              </option>
            ))}
          </select>
          <select aria-label="Sort lectures" className="filter-select" value={sortBy} onChange={(event) => setSortBy(event.target.value as SortOrder)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="title">Title A–Z</option>
            <option value="duration">Longest first</option>
          </select>
        </div>

        <span className="library-total">
          {loading ? 'Loading' : `${filtered.length} ${filtered.length === 1 ? 'lecture' : 'lectures'}`}
        </span>
      </div>

      <div className="status-pills" role="group" aria-label="Filter by status">
        {(['all', 'done', 'running', 'queued', 'failed'] as const).map((status) => {
          const count = status === 'all' ? lectures.length : lectures.filter((l) => l.status === status).length
          if (status !== 'all' && count === 0) return null
          const label = status === 'all' ? 'All' : status === 'done' ? 'Ready' : status === 'running' ? 'Processing' : status === 'queued' ? 'Queued' : 'Failed'
          return (
            <button
              key={status}
              type="button"
              className={`status-pill ${statusFilter === status ? 'status-pill-active' : ''}`}
              aria-pressed={statusFilter === status}
              onClick={() => setStatusFilter(status)}
            >
              {label}
              <span>{count}</span>
            </button>
          )
        })}
      </div>

      {error && (
        <div className="library-error" role="alert">
          <p>{error}</p>
          <button
            type="button"
            className="soft-button"
            onClick={() => {
              setLoading(true)
              void api
                .listLectures(query)
                .then((items) => {
                  setLectures(items)
                  setError('')
                })
                .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Could not load your library.'))
                .finally(() => setLoading(false))
            }}
          >
            Try again
          </button>
        </div>
      )}

      {loading && lectures.length === 0 ? (
        <div className="library-grid" aria-label="Loading lectures">
          {[0, 1, 2].map((item) => (
            <div key={item} className="lecture-skeleton surface" aria-hidden="true">
              <span />
              <div>
                <b />
                <i />
                <i />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length > 0 ? (
        <div className="library-grid">
          {filtered.map((lecture) => (
            <LectureCard key={lecture.id} lecture={lecture} />
          ))}
        </div>
      ) : (
        !error && (
          <section className="library-empty surface">
            <div className="empty-book">
              <BookOpen size={28} aria-hidden="true" />
              <span />
            </div>
            <h2 className="serif-heading">{searched || hasActiveFilter ? 'No matching lectures.' : 'No lectures yet.'}</h2>
            <p>{searched || hasActiveFilter ? 'Try another keyword, subject, or status filter.' : 'Your class recordings will find a home here.'}</p>
            {searched || hasActiveFilter ? (
              <button type="button" className="soft-button" onClick={clear}>
                Reset filters
              </button>
            ) : (
              <Link href="/" className="soft-button primary-button">
                Add your first lecture <ArrowRight size={15} aria-hidden="true" />
              </Link>
            )}
          </section>
        )
      )}
      {!loading && !hasActiveFilter && filtered.length > 0 && <p className="library-endnote">You&apos;re all caught up.</p>}
    </main>
  )
}
