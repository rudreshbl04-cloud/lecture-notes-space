'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Command, Search } from 'lucide-react'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'
import type { LectureSummary } from '@/lib/types'
import { formatDate } from '@/lib/utils'

export function CommandSearch() {
  const router = useRouter()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<LectureSummary[]>([])
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen(true)
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      window.setTimeout(() => inputRef.current?.focus(), 0)
      const controller = new AbortController()
      requestController.current = controller
      setLoading(true)
      void api.listLectures('', controller.signal).then((items) => { if (!controller.signal.aborted) setResults(items) }).catch(() => {
        if (!controller.signal.aborted) setResults([])
      }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  const searchTimer = useRef<number | null>(null)
  const requestController = useRef<AbortController | null>(null)

  useEffect(() => () => {
    if (searchTimer.current !== null) window.clearTimeout(searchTimer.current)
    requestController.current?.abort()
  }, [])

  const search = (value: string) => {
    setQuery(value)
    setActive(0)
    requestController.current?.abort()
    if (searchTimer.current !== null) window.clearTimeout(searchTimer.current)
    searchTimer.current = window.setTimeout(() => {
      const controller = new AbortController()
      requestController.current = controller
      setLoading(true)
      void api.listLectures(value, controller.signal).then((items) => { if (!controller.signal.aborted) setResults(items) }).catch(() => {
        if (!controller.signal.aborted) setResults([])
      }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    }, 200)
  }

  const choose = (lecture: LectureSummary) => {
    setOpen(false)
    router.push(lecture.status === 'done' ? `/lectures/${encodeURIComponent(lecture.id)}` : `/lectures/${encodeURIComponent(lecture.id)}/processing`)
  }

  return (
    <>
      <Button type="button" variant="outline" className="search-shortcut" onClick={() => setOpen(true)} aria-label="Search lectures, shortcut Command K">
        <Search size={15} aria-hidden="true" data-icon="inline-start" /><span>Search</span><kbd><Command size={11} aria-hidden="true" /> K</kbd>
      </Button>
      <dialog ref={dialogRef} className="search-dialog" onClose={() => { setOpen(false); setQuery(''); if (searchTimer.current !== null) window.clearTimeout(searchTimer.current); requestController.current?.abort() }} aria-label="Search your lecture library">
        <div className="search-dialog-inner">
          <label className="search-field"><Search size={18} aria-hidden="true" /><span className="sr-only">Search lectures</span><input ref={inputRef} value={query} onChange={(event) => search(event.target.value)} placeholder="Search titles and subjects…" onKeyDown={(event) => {
            if (event.key === 'ArrowDown') { event.preventDefault(); setActive((current) => Math.min(current + 1, results.length - 1)) }
            if (event.key === 'ArrowUp') { event.preventDefault(); setActive((current) => Math.max(0, current - 1)) }
            if (event.key === 'Enter' && results[active]) { event.preventDefault(); choose(results[active]) }
          }} /></label>
          <div className="search-results" aria-live="polite">
            {loading ? <p className="search-empty">Searching your library…</p> : results.length === 0 ? <p className="search-empty">{query ? 'No matching lectures.' : 'No lectures yet.'}</p> : results.map((lecture, index) => (
              <button type="button" key={lecture.id} className={`search-result ${active === index ? 'search-result-active' : ''}`} onMouseEnter={() => setActive(index)} onClick={() => choose(lecture)}>
                <span className="search-result-icon"><Search size={15} aria-hidden="true" /></span>
                <span className="search-result-copy"><strong>{lecture.title}</strong><small>{lecture.subject} · {formatDate(lecture.created_at)}</small></span>
                <span className="search-result-status">{lecture.status === 'done' ? 'Notes' : lecture.status}</span>
              </button>
            ))}
          </div>
          <div className="search-footer"><span>↑↓ Navigate</span><span>↵ Open lecture</span><span>Esc Close</span></div>
        </div>
      </dialog>
    </>
  )
}
