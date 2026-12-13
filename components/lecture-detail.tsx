'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, BookOpen, Check, Copy, Download, LoaderCircle, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { NotesView } from '@/components/notes-view'
import { QuestionList } from '@/components/question-list'
import { TranscriptView } from '@/components/transcript-view'
import { api, USE_MOCK } from '@/lib/api'
import type { Lecture } from '@/lib/types'
import { formatDate, formatDuration } from '@/lib/utils'

const tabs = ['Notes', 'Questions', 'Transcript'] as const
type Tab = typeof tabs[number]

export function LectureDetail({ id }: { id: string }) {
  const router = useRouter()
  const [lecture, setLecture] = useState<Lecture | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [activeTab, setActiveTab] = useState<Tab>('Notes')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const deleteDialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    void api.getLecture(id, controller.signal).then((value) => { setLecture(value); setLoadError('') }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setLoadError(reason instanceof Error ? reason.message : 'Could not load this lecture.')
    }).finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [id])

  useEffect(() => {
    const dialog = deleteDialog.current
    if (!dialog) return
    if (deleteOpen && !dialog.open) dialog.showModal()
    if (!deleteOpen && dialog.open) dialog.close()
  }, [deleteOpen])

  const copyNotes = async () => {
    if (!lecture) return
    try { await navigator.clipboard.writeText(lecture.notes); toast.success('Copied') }
    catch { toast.error('Could not copy notes. Check clipboard permissions.') }
  }

  const download = async () => {
    if (!lecture) return
    try { await api.downloadPdf(lecture.id, lecture.title); }
    catch (reason) { toast.error(reason instanceof Error ? reason.message : 'PDF download failed.') }
  }

  const remove = async () => {
    if (!lecture || deleting) return
    setDeleting(true)
    setDeleteError('')
    try {
      await api.deleteLecture(lecture.id)
      toast.success('Deleted')
      router.replace('/library')
    } catch (reason) {
      setDeleteError(reason instanceof Error ? reason.message : 'Could not delete this lecture.')
    } finally {
      setDeleting(false)
    }
  }

  if (loading) return <main className="shell detail-page"><div className="detail-skeleton"><LoaderCircle size={18} className="spin" aria-hidden="true"/>Loading lecture…</div></main>
  if (!lecture) return <main className="shell detail-page"><Link href="/library" className="back-link"><ArrowLeft size={15} aria-hidden="true"/>Back to library</Link><section className="surface missing-lecture"><h1 className="serif-heading">Lecture unavailable</h1><p>{loadError || 'This lecture could not be found.'}</p><Link href="/library" className="soft-button">Return to library</Link></section></main>

  return (
    <main className="shell detail-page">
      <Link href="/library" className="back-link"><ArrowLeft size={15} aria-hidden="true"/>Back to library</Link>
      <header className="lecture-header">
        <div className="lecture-heading-group"><div className="eyebrow">{lecture.subject || 'Unsorted'} <span aria-hidden="true">·</span> {lecture.language}</div><h1 className="serif-heading lecture-title">{lecture.title}</h1><div className="lecture-meta"><span>{formatDate(lecture.created_at)}</span><span>{formatDuration(lecture.duration, true)}</span><span className={`status-badge status-${lecture.status}`}>{lecture.status === 'done' ? 'Draft notes' : lecture.status}</span></div></div>
        <div className="lecture-actions"><button type="button" className="soft-button" onClick={download}><Download size={15} aria-hidden="true"/>Download PDF</button><button type="button" className="soft-button" onClick={copyNotes}><Copy size={15} aria-hidden="true"/>Copy notes</button><button type="button" className="soft-button danger-button" onClick={() => { setDeleteError(''); setDeleteOpen(true) }} aria-label="Delete lecture"><Trash2 size={15} aria-hidden="true"/><span className="delete-label">Delete</span></button></div>
      </header>
      <div className="draft-banner"><BookOpen size={16} aria-hidden="true"/><span>{USE_MOCK ? 'Demo notes use the lecture title and subject, not its audio.' : 'Draft notes are ready. Review before studying.'}</span>{USE_MOCK && <span className="simulated-chip">Simulated</span>}</div>
      <div className="detail-tabs" role="tablist" aria-label="Lecture content">
        {tabs.map((tab) => <button type="button" role="tab" aria-selected={activeTab === tab} aria-controls={`panel-${tab.toLowerCase()}`} id={`tab-${tab.toLowerCase()}`} key={tab} className={activeTab === tab ? 'detail-tab detail-tab-active' : 'detail-tab'} onClick={() => setActiveTab(tab)}>{tab}{tab === 'Questions' && <span className="tab-count">{lecture.questions.length}</span>}</button>)}
      </div>
      <section role="tabpanel" id={`panel-${activeTab.toLowerCase()}`} aria-labelledby={`tab-${activeTab.toLowerCase()}`} className="detail-panel">
        {activeTab === 'Notes' && <NotesView lecture={lecture} onFocusChange={() => undefined}/>}
        {activeTab === 'Questions' && <QuestionList questions={lecture.questions}/>}
        {activeTab === 'Transcript' && <TranscriptView cleaned={lecture.transcript} original={lecture.transcript_raw}/>}
      </section>
      <dialog ref={deleteDialog} className="confirm-dialog" onClose={() => setDeleteOpen(false)} aria-labelledby="delete-title" aria-describedby="delete-description">
        <div className="confirm-content"><span className="confirm-icon"><Trash2 size={18} aria-hidden="true"/></span><h2 id="delete-title">Delete this lecture?</h2><p id="delete-description">“{lecture.title}” and its notes will be removed from the library. This cannot be undone.</p>{deleteError && <p className="inline-error" role="alert">{deleteError}</p>}<div className="confirm-actions"><button type="button" className="soft-button" onClick={() => setDeleteOpen(false)} disabled={deleting}>Keep lecture</button><button type="button" className="soft-button delete-confirm" onClick={remove} disabled={deleting}>{deleting ? <><LoaderCircle size={15} className="spin" aria-hidden="true"/>Deleting…</> : <><Trash2 size={15} aria-hidden="true"/>Delete</>}</button></div></div>
      </dialog>
      <footer className="detail-footnote"><Check size={14} aria-hidden="true"/>Review the draft against the original recording before relying on it.</footer>
    </main>
  )
}
