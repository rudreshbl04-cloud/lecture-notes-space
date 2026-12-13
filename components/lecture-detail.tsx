'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Download,
  FileText,
  LoaderCircle,
  Pencil,
  Printer,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/components/auth-provider'
import { NotesView } from '@/components/notes-view'
import { QuestionList } from '@/components/question-list'
import { TranscriptView } from '@/components/transcript-view'
import { api } from '@/lib/api'
import type { Lecture, Question, Segment, SourceMode } from '@/lib/types'
import { formatDate, formatDuration } from '@/lib/utils'

const tabs = ['Notes', 'Questions', 'Transcript'] as const
type Tab = (typeof tabs)[number]

const sourceLabels: Record<SourceMode, string> = {
  audio_ai: 'Transcribed from audio',
  transcript_ai: 'Structured from transcript',
  topic_ai: 'AI study guide',
  sample: 'Curated sample lecture',
  demo: 'Study draft',
}

export function LectureDetail({ id }: { id: string }) {
  const router = useRouter()
  const { user } = useAuth()
  const [lecture, setLecture] = useState<Lecture | null>(null)
  const [cloning, setCloning] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [activeTab, setActiveTab] = useState<Tab>('Notes')
  const [focusTime, setFocusTime] = useState<number | null>(null)
  const [editingNotes, setEditingNotes] = useState(false)
  const [editingMeta, setEditingMeta] = useState(false)
  const [metaTitle, setMetaTitle] = useState('')
  const [metaSubject, setMetaSubject] = useState('')
  const [metaLanguage, setMetaLanguage] = useState('')
  const [metaVocab, setMetaVocab] = useState('')
  const [savingMeta, setSavingMeta] = useState(false)
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const deleteDialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    void api
      .getLecture(id, controller.signal)
      .then((value) => {
        setLecture(value)
        setMetaTitle(value.title)
        setMetaSubject(value.subject)
        setMetaLanguage(value.language)
        setMetaVocab(value.vocab || '')
        setLoadError('')
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setLoadError(reason instanceof Error ? reason.message : 'Could not load this lecture.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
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
    try {
      await navigator.clipboard.writeText(lecture.notes)
      toast.success('Notes copied to clipboard')
    } catch {
      toast.error('Could not copy notes. Check clipboard permissions.')
    }
  }

  const downloadMarkdown = () => {
    if (!lecture) return
    const slug =
      lecture.title
        .trim()
        .replace(/[^a-z0-9]+/gi, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase() || 'lecture-notes'
    const blob = new Blob([lecture.notes], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${slug}.md`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    toast.success('Markdown exported')
  }

  const downloadPdf = async () => {
    if (!lecture || downloadingPdf) return
    setDownloadingPdf(true)
    try {
      await api.downloadPdf(lecture.id, lecture.title)
      toast.success('PDF downloaded')
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : 'PDF download failed.')
    } finally {
      setDownloadingPdf(false)
    }
  }

  const saveMeta = async () => {
    if (!lecture || savingMeta) return
    setSavingMeta(true)
    try {
      const updated = await api.updateLecture(lecture.id, {
        title: metaTitle.trim() || lecture.title,
        subject: metaSubject.trim() || lecture.subject,
        language: metaLanguage.trim() || lecture.language,
        vocab: metaVocab.trim(),
      })
      setLecture(updated)
      setEditingMeta(false)
      toast.success('Lecture details updated')
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : 'Could not save lecture details.')
    } finally {
      setSavingMeta(false)
    }
  }

  const saveEditedNotes = async (nextNotes: string) => {
    if (!lecture) return
    const updated = await api.updateLecture(lecture.id, { notes: nextNotes })
    setLecture(updated)
    setEditingNotes(false)
    toast.success('Notes saved')
  }

  const saveEditedQuestions = async (nextQuestions: Question[]) => {
    if (!lecture) return
    const updated = await api.updateLecture(lecture.id, { questions: nextQuestions })
    setLecture(updated)
    toast.success('Questions updated')
  }

  const saveEditedTranscript = async (nextTranscript: Segment[]) => {
    if (!lecture) return
    const updated = await api.updateLecture(lecture.id, { transcript: nextTranscript })
    setLecture(updated)
    toast.success('Transcript updated')
  }

  const jumpToTranscriptMinute = (minute: number) => {
    setFocusTime(minute * 60)
    setActiveTab('Transcript')
  }

  const isOwner = Boolean(lecture && user && lecture.user_id && lecture.user_id === user.id)
  const isSample = Boolean(lecture && lecture.user_id == null)

  const cloneToLibrary = async () => {
    if (!lecture || cloning) return
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/lectures/${lecture.id}`)}`)
      return
    }
    setCloning(true)
    try {
      const copy = await api.cloneLecture(lecture.id)
      toast.success('Copied to your library')
      router.push(`/lectures/${encodeURIComponent(copy.id)}`)
    } catch (reason) {
      toast.error(reason instanceof Error ? reason.message : 'Could not copy this lecture.')
    } finally {
      setCloning(false)
    }
  }

  const remove = async () => {
    if (!lecture || deleting) return
    setDeleting(true)
    setDeleteError('')
    try {
      await api.deleteLecture(lecture.id)
      toast.success('Lecture deleted')
      router.replace('/library')
    } catch (reason) {
      setDeleteError(reason instanceof Error ? reason.message : 'Could not delete this lecture.')
    } finally {
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <main className="shell detail-page">
        <div className="detail-skeleton">
          <LoaderCircle size={18} className="spin" aria-hidden="true" />
          Loading lecture…
        </div>
      </main>
    )
  }

  if (!lecture) {
    return (
      <main className="shell detail-page">
        <Link href="/library" className="back-link">
          <ArrowLeft size={15} aria-hidden="true" />
          Back to library
        </Link>
        <section className="surface missing-lecture">
          <h1 className="serif-heading">Lecture unavailable</h1>
          <p>{loadError || 'This lecture could not be found.'}</p>
          <Link href="/library" className="soft-button">
            Return to library
          </Link>
        </section>
      </main>
    )
  }

  const sourceText = sourceLabels[lecture.source_mode ?? 'sample'] ?? 'Study notes'

  return (
    <main className="shell detail-page">
      <Link href="/library" className="back-link no-print">
        <ArrowLeft size={15} aria-hidden="true" />
        Back to library
      </Link>
      <header className="lecture-header">
        <div className="lecture-heading-group">
          <div className="eyebrow">
            {lecture.subject || 'General Studies'} <span aria-hidden="true">·</span> {lecture.language}
          </div>
          <h1 className="serif-heading lecture-title">{lecture.title}</h1>
          <div className="lecture-meta">
            <span>{formatDate(lecture.created_at)}</span>
            <span>{formatDuration(lecture.duration, true)}</span>
            <span className={`status-badge status-${lecture.status}`}>{lecture.status === 'done' ? 'Ready' : lecture.status}</span>
          </div>
        </div>
        <div className="lecture-actions no-print">
          <button type="button" className="soft-button primary-button" onClick={downloadPdf} disabled={downloadingPdf}>
            {downloadingPdf ? <LoaderCircle size={15} className="spin" aria-hidden="true" /> : <Download size={15} aria-hidden="true" />}
            Download PDF
          </button>
          <button type="button" className="soft-button" onClick={downloadMarkdown}>
            <FileText size={15} aria-hidden="true" />
            Export .md
          </button>
          <button type="button" className="soft-button" onClick={copyNotes}>
            <Copy size={15} aria-hidden="true" />
            Copy notes
          </button>
          {isOwner && (
            <>
              <button
                type="button"
                className="soft-button"
                onClick={() => {
                  setMetaTitle(lecture.title)
                  setMetaSubject(lecture.subject)
                  setMetaLanguage(lecture.language)
                  setMetaVocab(lecture.vocab || '')
                  setEditingMeta((v) => !v)
                }}
              >
                <Pencil size={15} aria-hidden="true" />
                {editingMeta ? 'Close details' : 'Edit details'}
              </button>
              <button
                type="button"
                className="soft-button"
                onClick={() => {
                  setActiveTab('Notes')
                  setEditingNotes((v) => !v)
                }}
              >
                <Pencil size={15} aria-hidden="true" />
                {editingNotes ? 'Close notes' : 'Edit notes'}
              </button>
            </>
          )}
          {isSample && (
            <button type="button" className="soft-button" onClick={cloneToLibrary} disabled={cloning}>
              {cloning ? <LoaderCircle size={15} className="spin" aria-hidden="true" /> : <Pencil size={15} aria-hidden="true" />}
              {user ? 'Copy to edit' : 'Sign in to edit'}
            </button>
          )}
          <button type="button" className="soft-button" onClick={() => window.print()} aria-label="Print lecture notes">
            <Printer size={15} aria-hidden="true" />
          </button>
          {isOwner && (
            <button
              type="button"
              className="soft-button danger-button"
              onClick={() => {
                setDeleteError('')
                setDeleteOpen(true)
              }}
              aria-label="Delete lecture"
            >
              <Trash2 size={15} aria-hidden="true" />
              <span className="delete-label">Delete</span>
            </button>
          )}
        </div>
      </header>

      {editingMeta && (
        <section className="surface meta-editor no-print" aria-label="Edit lecture metadata">
          <div className="details-grid">
            <label className="form-field form-field-wide">
              <span>Title</span>
              <input className="input-control" value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} maxLength={160} />
            </label>
            <label className="form-field">
              <span>Subject</span>
              <input className="input-control" value={metaSubject} onChange={(e) => setMetaSubject(e.target.value)} maxLength={80} />
            </label>
            <label className="form-field">
              <span>Language</span>
              <input className="input-control" value={metaLanguage} onChange={(e) => setMetaLanguage(e.target.value)} maxLength={40} />
            </label>
            <label className="form-field form-field-wide">
              <span>Subject keywords</span>
              <input className="input-control" value={metaVocab} onChange={(e) => setMetaVocab(e.target.value)} maxLength={1000} />
            </label>
          </div>
          <div className="notes-editor-actions">
            <button type="button" className="soft-button" onClick={() => setEditingMeta(false)} disabled={savingMeta}>
              <X size={14} aria-hidden="true" />
              Cancel
            </button>
            <button type="button" className="soft-button primary-button" onClick={saveMeta} disabled={savingMeta}>
              {savingMeta ? <LoaderCircle size={14} className="spin" aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
              Save details
            </button>
          </div>
        </section>
      )}

      <div className="draft-banner no-print">
        <BookOpen size={16} aria-hidden="true" />
        <span>
          {lecture.source_mode === 'audio_ai'
            ? 'Transcribed and structured from your lecture recording. Edit any section, question, or transcript segment below.'
            : lecture.source_mode === 'sample'
              ? 'Curated sample lecture — you can edit notes, add flashcards, or customize transcript segments and save changes.'
              : 'Every section is editable: refine notes, add or edit study questions, or correct transcript lines.'}
        </span>
        <span className="simulated-chip">{sourceText}</span>
      </div>

      <div className="detail-tabs no-print" role="tablist" aria-label="Lecture content">
        {tabs.map((tab) => (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls={`panel-${tab.toLowerCase()}`}
            id={`tab-${tab.toLowerCase()}`}
            key={tab}
            className={activeTab === tab ? 'detail-tab detail-tab-active' : 'detail-tab'}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
            {tab === 'Questions' && <span className="tab-count">{lecture.questions.length}</span>}
            {tab === 'Transcript' && <span className="tab-count">{lecture.transcript.length}</span>}
          </button>
        ))}
      </div>

      <section role="tabpanel" id={`panel-${activeTab.toLowerCase()}`} aria-labelledby={`tab-${activeTab.toLowerCase()}`} className="detail-panel">
        {activeTab === 'Notes' && (
          <NotesView
            lecture={lecture}
            editing={isOwner && editingNotes}
            onStartEdit={isOwner ? () => setEditingNotes(true) : undefined}
            onCancelEdit={() => setEditingNotes(false)}
            onSaveEdit={isOwner ? saveEditedNotes : undefined}
            onJumpToTime={jumpToTranscriptMinute}
          />
        )}
        {activeTab === 'Questions' && (
          <QuestionList
            lectureId={lecture.id}
            questions={lecture.questions}
            onJumpToTime={jumpToTranscriptMinute}
            onSaveQuestions={isOwner ? saveEditedQuestions : undefined}
          />
        )}
        {activeTab === 'Transcript' && (
          <TranscriptView
            cleaned={lecture.transcript}
            original={lecture.transcript_raw}
            focusTime={focusTime}
            onSaveTranscript={isOwner ? saveEditedTranscript : undefined}
          />
        )}
      </section>

      <dialog
        ref={deleteDialog}
        className="confirm-dialog"
        onClose={() => setDeleteOpen(false)}
        aria-labelledby="delete-title"
        aria-describedby="delete-description"
      >
        <div className="confirm-content">
          <span className="confirm-icon">
            <Trash2 size={18} aria-hidden="true" />
          </span>
          <h2 id="delete-title">Delete this lecture?</h2>
          <p id="delete-description">“{lecture.title}” and its notes will be removed from the library. This cannot be undone.</p>
          {deleteError && (
            <p className="inline-error" role="alert">
              {deleteError}
            </p>
          )}
          <div className="confirm-actions">
            <button type="button" className="soft-button" onClick={() => setDeleteOpen(false)} disabled={deleting}>
              Keep lecture
            </button>
            <button type="button" className="soft-button delete-confirm" onClick={remove} disabled={deleting}>
              {deleting ? (
                <>
                  <LoaderCircle size={15} className="spin" aria-hidden="true" />
                  Deleting…
                </>
              ) : (
                <>
                  <Trash2 size={15} aria-hidden="true" />
                  Delete
                </>
              )}
            </button>
          </div>
        </div>
      </dialog>

      <footer className="detail-footnote">
        <Check size={14} aria-hidden="true" />
        Verify formulas, definitions, and dates against your course syllabus or recording.
      </footer>
    </main>
  )
}
