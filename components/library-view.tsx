'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, BookOpen, Search, X } from 'lucide-react'
import { LectureCard } from '@/components/lecture-card'
import { api } from '@/lib/api'
import type { LectureSummary } from '@/lib/types'

export function LibraryView() {
  const [lectures, setLectures] = useState<LectureSummary[]>([])
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searched, setSearched] = useState(false)
  const timer = useRef<number | null>(null)
  const requestController = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    requestController.current = controller
    void api.listLectures('', controller.signal).then((items) => { setLectures(items); setError('') }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Could not load your library.')
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => { controller.abort(); if (timer.current !== null) window.clearTimeout(timer.current) }
  }, [])

  const search = (value: string) => {
    setQuery(value)
    requestController.current?.abort()
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const controller = new AbortController()
      requestController.current = controller
      setLoading(true)
      setSearched(true)
      void api.listLectures(value, controller.signal).then((items) => { setLectures(items); setError('') }).catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Search failed.')
      }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    }, 300)
  }

  const clear = () => {
    setQuery('')
    setSearched(false)
    requestController.current?.abort()
    if (timer.current !== null) window.clearTimeout(timer.current)
    const controller = new AbortController()
    requestController.current = controller
    setLoading(true)
    void api.listLectures('', controller.signal).then((items) => { setLectures(items); setError('') }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Could not load your library.')
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
  }

  return (
    <main className="shell library-page">
      <header className="library-header"><div><span className="eyebrow">Your study archive</span><h1 className="serif-heading">Library</h1><p>Every lecture, ready when you are.</p></div><Link href="/" className="soft-button primary-button">New lecture <ArrowRight size={15} aria-hidden="true"/></Link></header>
      <div className="library-tools"><label className="library-search"><Search size={17} aria-hidden="true"/><span className="sr-only">Search your library</span><input value={query} onChange={(event) => search(event.target.value)} placeholder="Search lectures or subjects"/>{query && <button type="button" aria-label="Clear search" onClick={clear}><X size={15} aria-hidden="true"/></button>}<kbd>⌘ K</kbd></label><span className="library-total">{loading ? 'Loading' : `${lectures.length} ${lectures.length === 1 ? 'lecture' : 'lectures'}`}</span></div>
      {error && <div className="library-error" role="alert"><p>{error}</p><button type="button" className="soft-button" onClick={() => { setLoading(true); void api.listLectures(query).then((items) => { setLectures(items); setError('') }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Could not load your library.')).finally(() => setLoading(false)) }}>Try again</button></div>}
      {loading && lectures.length === 0 ? <div className="library-grid" aria-label="Loading lectures">{[0, 1, 2].map((item) => <div key={item} className="lecture-skeleton surface" aria-hidden="true"><span/><div><b/><i/><i/></div></div>)}</div> : lectures.length > 0 ? <div className="library-grid">{lectures.map((lecture) => <LectureCard key={lecture.id} lecture={lecture}/>)}</div> : !error && <section className="library-empty surface"><div className="empty-book"><BookOpen size={28} aria-hidden="true"/><span/></div><h2 className="serif-heading">{searched || query ? 'No matching lectures.' : 'No lectures yet.'}</h2><p>{searched || query ? 'Try another title or subject.' : 'Your class recordings will find a home here.'}</p>{searched || query ? <button type="button" className="soft-button" onClick={clear}>Clear search</button> : <Link href="/" className="soft-button primary-button">Add your first lecture <ArrowRight size={15} aria-hidden="true"/></Link>}</section>}
      {!loading && !searched && !query.trim() && lectures.length > 0 && <p className="library-endnote">You&apos;re all caught up.</p>}
    </main>
  )
}
