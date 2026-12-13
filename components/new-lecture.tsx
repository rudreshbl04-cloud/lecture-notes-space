'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  AudioLines,
  BookOpen,
  Check,
  FileAudio2,
  FileText,
  FileUp,
  HelpCircle,
  LoaderCircle,
  Mic,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { Recorder } from '@/components/recorder'
import { useAuth } from '@/components/auth-provider'
import { ApiError, api, API_BASE_URL, USE_MOCK } from '@/lib/api'
import { formatDuration, formatFileSize, isLocalApiUrl } from '@/lib/utils'
import type { CreateLectureInput } from '@/lib/types'

const ACCEPTED_EXTENSIONS = ['mp3', 'wav', 'm4a', 'webm', 'ogg']
const MAX_FILE_SIZE = 200 * 1024 * 1024

function validateFile(file: File) {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (!ACCEPTED_EXTENSIONS.includes(extension)) return 'Choose an MP3, WAV, M4A, WEBM, or OGG audio file.'
  if (file.size > MAX_FILE_SIZE) return 'This file is over 200 MB. Choose a shorter recording.'
  if (file.size === 0) return 'This file is empty. Choose another audio recording.'
  return ''
}

function cleanFileTitle(name: string) {
  return name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
}

export function NewLecture() {
  const router = useRouter()
  const { user, loading: authLoading } = useAuth()
  const prefersReducedMotion = useReducedMotion()
  const inputRef = useRef<HTMLInputElement>(null)
  const uploadController = useRef<AbortController | null>(null)

  useEffect(() => () => uploadController.current?.abort(), [])

  const [mode, setMode] = useState<'upload' | 'record'>('upload')
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [detectedDuration, setDetectedDuration] = useState(0)
  const [title, setTitle] = useState('')
  const [titleEdited, setTitleEdited] = useState(false)
  const [subject, setSubject] = useState('')
  const [language, setLanguage] = useState<'auto' | 'en' | 'kn'>('auto')
  const [vocab, setVocab] = useState('')
  const [transcriptHint, setTranscriptHint] = useState('')
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!file) {
      setPreviewUrl('')
      setDetectedDuration(0)
      return
    }
    const objectUrl = URL.createObjectURL(file)
    setPreviewUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])

  const setSelectedFile = (nextFile: File | null, meta?: { duration?: number; transcriptHint?: string }) => {
    if (!nextFile) return
    const validationError = validateFile(nextFile)
    if (validationError) {
      setFile(null)
      setError(validationError)
      return
    }
    setError('')
    setFile(nextFile)
    if (meta?.duration) setDetectedDuration(meta.duration)
    if (meta?.transcriptHint) setTranscriptHint(meta.transcriptHint)
    if (!titleEdited) setTitle(cleanFileTitle(nextFile.name))
  }

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => setSelectedFile(event.target.files?.[0] ?? null)
  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    setSelectedFile(event.dataTransfer.files[0] ?? null)
  }

  const removeFile = () => {
    setFile(null)
    setDetectedDuration(0)
    if (inputRef.current) inputRef.current.value = ''
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    if (!user) {
      router.push('/login?next=/')
      return
    }
    if (!file && !transcriptHint.trim()) {
      setError('Choose an audio file, record a lecture, or paste transcript text first.')
      return
    }
    if (file) {
      const validationError = validateFile(file)
      if (validationError) {
        setError(validationError)
        return
      }
    }
    const resolvedTitle = title.trim() || (file ? cleanFileTitle(file.name) : '') || 'Untitled Lecture'
    setError('')
    setBusy(true)
    setProgress(0)
    const input: CreateLectureInput = {
      file: file ?? undefined,
      title: resolvedTitle,
      subject: subject.trim(),
      language,
      vocab: vocab.trim(),
      duration: detectedDuration || undefined,
      transcriptHint: transcriptHint.trim() || undefined,
    }
    const controller = new AbortController()
    uploadController.current = controller
    try {
      const lecture = await api.createLecture(input, setProgress, controller.signal)
      if (!controller.signal.aborted) {
        if (lecture.status === 'done') {
          router.push(`/lectures/${encodeURIComponent(lecture.id)}`)
        } else {
          router.push(`/lectures/${encodeURIComponent(lecture.id)}/processing`)
        }
      }
    } catch (reason) {
      if (!controller.signal.aborted) {
        setBusy(false)
        if (reason instanceof ApiError && reason.status === 401) {
          router.push('/login?next=/')
          return
        }
        setError(reason instanceof Error ? reason.message : 'Upload failed. Try again.')
      }
    } finally {
      if (uploadController.current === controller) uploadController.current = null
    }
  }

  const localCopy = isLocalApiUrl(API_BASE_URL)

  return (
    <motion.main
      className="shell new-page"
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: 'easeOut' }}
    >
      <section className="hero-copy">
        <div className="eyebrow hero-kicker">
          <span className="kicker-dot" />
          Structured study workspace
        </div>
        <h1 className="serif-heading hero-title">
          Lectures, into <em>notes.</em>
        </h1>
        <p className="hero-subtitle">
          Drop class audio or record live to generate timestamped notes, practice questions, searchable transcripts, and exportable PDFs.
        </p>
      </section>

      <section className="composer surface" aria-label="Create lecture notes">
        <div className="composer-topline">
          <div>
            <span className="eyebrow">New lecture</span>
            <p className="composer-caption">Start with an audio recording or lecture transcript.</p>
          </div>
          <div className="mode-switch" role="group" aria-label="Audio source">
            <button
              type="button"
              aria-pressed={mode === 'upload'}
              className={mode === 'upload' ? 'mode-active' : ''}
              onClick={() => {
                setMode('upload')
                setError('')
              }}
            >
              <Upload size={15} aria-hidden="true" />
              Upload
            </button>
            <button
              type="button"
              aria-pressed={mode === 'record'}
              className={mode === 'record' ? 'mode-active' : ''}
              onClick={() => {
                setMode('record')
                setError('')
              }}
            >
              <Mic size={15} aria-hidden="true" />
              Record
            </button>
          </div>
        </div>

        <form onSubmit={submit} noValidate>
          {mode === 'upload' ? (
            <>
              <input
                ref={inputRef}
                className="sr-only"
                type="file"
                accept=".mp3,.wav,.m4a,.webm,.ogg,audio/mpeg,audio/wav,audio/mp4,audio/webm,audio/ogg"
                onChange={handleFileInput}
                aria-label="Choose an audio file"
              />
              {file ? (
                <div className="selected-file">
                  <span className="file-icon">
                    <FileAudio2 size={21} aria-hidden="true" />
                  </span>
                  <div className="file-copy">
                    <strong>{file.name}</strong>
                    <span>
                      {formatFileSize(file.size)}
                      {detectedDuration > 0 ? ` · ${formatDuration(detectedDuration, true)}` : ''} · Audio ready
                    </span>
                  </div>
                  <audio
                    className="audio-preview"
                    controls
                    src={previewUrl || undefined}
                    aria-label="Audio file preview"
                    onLoadedMetadata={(event) => {
                      const dur = event.currentTarget.duration
                      if (Number.isFinite(dur) && dur > 0) setDetectedDuration(Math.round(dur))
                    }}
                  />
                  <button type="button" className="remove-file" onClick={removeFile} aria-label="Remove selected file">
                    <Trash2 size={16} aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <div
                  className={`dropzone ${dragging ? 'dropzone-active' : ''}`}
                  onDragOver={(event) => {
                    event.preventDefault()
                    setDragging(true)
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={handleDrop}
                >
                  <button type="button" className="dropzone-content" onClick={() => inputRef.current?.click()}>
                    <span className="upload-symbol">
                      <FileUp size={23} aria-hidden="true" />
                    </span>
                    <strong>
                      Drop your audio here, or <span>browse files</span>
                    </strong>
                    <small>
                      MP3, WAV, M4A, WEBM, OGG <span aria-hidden="true">·</span> Up to 200 MB
                    </small>
                  </button>
                </div>
              )}
            </>
          ) : (
            <Recorder
              onUse={(recordedFile, meta) => {
                setSelectedFile(recordedFile, meta)
                setMode('upload')
              }}
            />
          )}

          <div className="composer-title-row">
            <label className="form-field form-field-wide">
              <span>
                Lecture title <small>Auto-filled from your file, or customize it</small>
              </span>
              <input
                className="input-control"
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value)
                  setTitleEdited(true)
                }}
                placeholder="e.g. Data Structures: Dijkstra’s Shortest Path"
                maxLength={160}
              />
            </label>
          </div>

          <details className="details-disclosure" open={Boolean(transcriptHint)}>
            <summary>
              <span>Course context &amp; transcript notes</span>
              <span className="optional-label">Subject, language, keywords</span>
            </summary>
            <div className="details-grid">
              <label className="form-field">
                <span>Subject</span>
                <input
                  className="input-control"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  placeholder="e.g. Computer Science"
                  maxLength={80}
                />
              </label>
              <label className="form-field">
                <span>Language</span>
                <select
                  className="input-control"
                  value={language}
                  onChange={(event) => setLanguage(event.target.value as 'auto' | 'en' | 'kn')}
                >
                  <option value="auto">Auto-detect</option>
                  <option value="en">English</option>
                  <option value="kn">Kannada</option>
                </select>
              </label>
              <label className="form-field form-field-wide">
                <span>
                  Subject keywords <small>Improve technical names and terms</small>
                </span>
                <input
                  className="input-control"
                  value={vocab}
                  onChange={(event) => setVocab(event.target.value)}
                  placeholder="e.g. Dijkstra, adjacency list, priority queue"
                  maxLength={1000}
                />
              </label>
              <label className="form-field form-field-wide">
                <span>
                  Transcript or rough class notes <small>Optional — speeds up or supplements audio notes</small>
                </span>
                <textarea
                  className="input-control vocab-input"
                  value={transcriptHint}
                  onChange={(event) => setTranscriptHint(event.target.value)}
                  placeholder="Paste rough lecture notes or transcript text here (you can also submit text without uploading audio)…"
                  maxLength={20000}
                  rows={3}
                />
              </label>
            </div>
          </details>

          {!authLoading && !user && (
            <div className="auth-banner">
              <span>Sign in to save, process, and edit your lectures privately.</span>
              <Link href="/login?next=/" className="soft-button">
                Sign in <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          )}

          {error && (
            <p className="inline-error" role="alert">
              {error}
            </p>
          )}
          {busy && (
            <div className="upload-progress" aria-live="polite">
              <div className="progress-copy">
                <span>{USE_MOCK ? 'Preparing lecture' : 'Uploading & creating lecture'}</span>
                <span>{progress}%</span>
              </div>
              <div
                className="progress-track"
                role="progressbar"
                aria-label="Audio upload progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress}
              >
                <span style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}
          <div className="create-row">
            <p className="privacy-note">
              <span className="privacy-check">
                <Check size={12} aria-hidden="true" />
              </span>
              {localCopy
                ? `Connected to local API (${API_BASE_URL})`
                : 'AI-processed & saved to your study library · Export as PDF or Markdown'}
            </p>
            <button type="submit" className="soft-button primary-button create-button" disabled={busy || (!file && !transcriptHint.trim())}>
              {busy ? (
                <>
                  <LoaderCircle size={16} className="spin" aria-hidden="true" />
                  Creating…
                </>
              ) : (
                <>
                  Create notes <span aria-hidden="true">→</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      <div className="below-composer">
        <span>
          <AudioLines size={15} aria-hidden="true" /> English, Kannada, and multilingual lectures
        </span>
        <span>Recordings over 20 min work best as uploaded MP3/M4A files</span>
      </div>

      <section className="home-overview" aria-label="How Lecture to Notes works">
        <div className="overview-header">
          <div>
            <span className="eyebrow">Built for deep study</span>
            <h2 className="serif-heading">Everything in one quiet place</h2>
          </div>
          <Link href="/lectures/demo-linked-lists" className="soft-button">
            Explore sample lecture <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
        <div className="overview-grid">
          <article className="surface overview-card">
            <span className="overview-icon">
              <FileText size={18} aria-hidden="true" />
            </span>
            <h3>Timestamped Notes</h3>
            <p>Cleanly sectioned Markdown notes with minute anchors, highlighted instructor emphasis, and structured comparison tables.</p>
          </article>
          <article className="surface overview-card">
            <span className="overview-icon">
              <HelpCircle size={18} aria-hidden="true" />
            </span>
            <h3>Active-Recall Study Mode</h3>
            <p>Short-answer, explanation, and comparison questions with keyboard-driven flashcard study and progress tracking.</p>
          </article>
          <article className="surface overview-card">
            <span className="overview-icon">
              <Sparkles size={18} aria-hidden="true" />
            </span>
            <h3>Cleaned &amp; Raw Transcripts</h3>
            <p>Switch between cleaned prose and verbatim speech, search terms in context, and jump straight to stressed moments.</p>
          </article>
          <article className="surface overview-card">
            <span className="overview-icon">
              <BookOpen size={18} aria-hidden="true" />
            </span>
            <h3>Real PDF &amp; Markdown Export</h3>
            <p>Download formatted PDF study packets, export raw Markdown, edit notes inline, or print distraction-free handouts.</p>
          </article>
        </div>
      </section>
    </motion.main>
  )
}
