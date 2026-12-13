'use client'

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { motion, useReducedMotion } from 'framer-motion'
import { AudioLines, Check, FileAudio2, FileUp, LoaderCircle, Mic, Trash2, Upload } from 'lucide-react'
import { Recorder } from '@/components/recorder'
import { api, API_BASE_URL, USE_MOCK } from '@/lib/api'
import { formatFileSize, isLocalApiUrl } from '@/lib/utils'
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

export function NewLecture() {
  const router = useRouter()
  const prefersReducedMotion = useReducedMotion()
  const inputRef = useRef<HTMLInputElement>(null)
  const uploadController = useRef<AbortController | null>(null)

  useEffect(() => () => uploadController.current?.abort(), [])
  const [mode, setMode] = useState<'upload' | 'record'>('upload')
  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [title, setTitle] = useState('')

  useEffect(() => {
    if (!file) { setPreviewUrl(''); return }
    const objectUrl = URL.createObjectURL(file)
    setPreviewUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])
  const [titleEdited, setTitleEdited] = useState(false)
  const [subject, setSubject] = useState('')
  const [language, setLanguage] = useState<'auto' | 'en' | 'kn'>('auto')
  const [vocab, setVocab] = useState('')
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const setSelectedFile = (nextFile: File | null) => {
    if (!nextFile) return
    const validationError = validateFile(nextFile)
    if (validationError) { setFile(null); setError(validationError); return }
    setError('')
    setFile(nextFile)
    if (!titleEdited) setTitle(nextFile.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim())
  }

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => setSelectedFile(event.target.files?.[0] ?? null)
  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    setSelectedFile(event.dataTransfer.files[0] ?? null)
  }

  const removeFile = () => {
    setFile(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    if (!file) { setError('Choose an audio file or make a recording first.'); return }
    const validationError = validateFile(file)
    if (validationError) { setError(validationError); return }
    if (!title.trim()) { setError('Add a title for this lecture.'); return }
    setError('')
    setBusy(true)
    setProgress(0)
    const input: CreateLectureInput = { file, title: title.trim(), subject: subject.trim(), language, vocab: vocab.trim() }
    const controller = new AbortController()
    uploadController.current = controller
    try {
      const lecture = await api.createLecture(input, setProgress, controller.signal)
      if (!controller.signal.aborted) router.push(`/lectures/${encodeURIComponent(lecture.id)}/processing`)
    } catch (reason) {
      if (!controller.signal.aborted) {
        setBusy(false)
        setError(reason instanceof Error ? reason.message : 'Upload failed. Try again.')
      }
    } finally {
      if (uploadController.current === controller) uploadController.current = null
    }
  }

  const localCopy = isLocalApiUrl(API_BASE_URL)

  return (
    <motion.main className="shell new-page" initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, ease: 'easeOut' }}>
      <section className="hero-copy">
        <div className="eyebrow hero-kicker"><span className="kicker-dot" />A quieter way to study</div>
        <h1 className="serif-heading hero-title">Lectures, into <em>notes.</em></h1>
        <p className="hero-subtitle">Drop audio or record. {localCopy ? 'Everything stays on your laptop.' : 'Audio is sent to your configured server.'}</p>
      </section>

      <section className="composer surface" aria-label="Create lecture notes">
        <div className="composer-topline">
          <div><span className="eyebrow">New lecture</span><p className="composer-caption">Start with a recording from class.</p></div>
          <div className="mode-switch" role="group" aria-label="Audio source">
            <button type="button" aria-pressed={mode === 'upload'} className={mode === 'upload' ? 'mode-active' : ''} onClick={() => { setMode('upload'); setError('') }}><Upload size={15} aria-hidden="true" />Upload</button>
            <button type="button" aria-pressed={mode === 'record'} className={mode === 'record' ? 'mode-active' : ''} onClick={() => { setMode('record'); setError('') }}><Mic size={15} aria-hidden="true" />Record</button>
          </div>
        </div>

        <form onSubmit={submit} noValidate>
          {mode === 'upload' ? (
            <>
              <input ref={inputRef} className="sr-only" type="file" accept=".mp3,.wav,.m4a,.webm,.ogg,audio/mpeg,audio/wav,audio/mp4,audio/webm,audio/ogg" onChange={handleFileInput} aria-label="Choose an audio file" />
              {file ? (
                <div className="selected-file">
                  <span className="file-icon"><FileAudio2 size={21} aria-hidden="true" /></span>
                  <div className="file-copy"><strong>{file.name}</strong><span>{formatFileSize(file.size)} · Audio ready</span></div>
                  <audio className="audio-preview" controls src={previewUrl || undefined} aria-label="Audio file preview" />
                  <button type="button" className="remove-file" onClick={removeFile} aria-label="Remove selected file"><Trash2 size={16} aria-hidden="true" /></button>
                </div>
              ) : (
                <div className={`dropzone ${dragging ? 'dropzone-active' : ''}`} onDragOver={(event) => { event.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)} onDrop={handleDrop}>
                  <button type="button" className="dropzone-content" onClick={() => inputRef.current?.click()}>
                    <span className="upload-symbol"><FileUp size={23} aria-hidden="true" /></span>
                    <strong>Drop your audio here, or <span>browse files</span></strong>
                    <small>MP3, WAV, M4A, WEBM, OGG <span aria-hidden="true">·</span> Up to 200 MB</small>
                  </button>
                </div>
              )}
            </>
          ) : <Recorder onUse={(recordedFile) => { setSelectedFile(recordedFile); setMode('upload') }} />}

          <details className="details-disclosure">
            <summary><span>Lecture details</span><span className="optional-label">Optional</span></summary>
            <div className="details-grid">
              <label className="form-field form-field-wide"><span>Title</span><input className="input-control" value={title} onChange={(event) => { setTitle(event.target.value); setTitleEdited(true) }} placeholder="e.g. Introduction to algorithms" maxLength={160} /></label>
              <label className="form-field"><span>Subject</span><input className="input-control" value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="e.g. Computer science" maxLength={80} /></label>
              <label className="form-field"><span>Language</span><select className="input-control" value={language} onChange={(event) => setLanguage(event.target.value as 'auto' | 'en' | 'kn')}><option value="auto">Auto-detect</option><option value="en">English</option><option value="kn">Kannada</option></select></label>
              <label className="form-field form-field-wide"><span>Subject keywords <small>Help with names and terms</small></span><textarea className="input-control vocab-input" value={vocab} onChange={(event) => setVocab(event.target.value)} placeholder="e.g. Dijkstra, adjacency list, graph traversal" maxLength={1000} rows={2} /></label>
            </div>
          </details>

          {error && <p className="inline-error" role="alert">{error}</p>}
          {busy && <div className="upload-progress" aria-live="polite"><div className="progress-copy"><span>{USE_MOCK ? 'Simulating upload' : 'Uploading audio'}</span><span>{progress}%</span></div><div className="progress-track" role="progressbar" aria-label="Audio upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></div></div>}
          <div className="create-row">
            <p className="privacy-note"><span className="privacy-check"><Check size={12} aria-hidden="true" /></span>{USE_MOCK ? 'Demo mode · no audio is processed' : localCopy ? 'Sent only to your local backend' : 'Sent to your configured server'}</p>
            <button type="submit" className="soft-button primary-button create-button" disabled={busy || !file}>
              {busy ? <><LoaderCircle size={16} className="spin" aria-hidden="true" />Uploading…</> : <>Create notes <span aria-hidden="true">→</span></>}
            </button>
          </div>
        </form>
      </section>

      <div className="below-composer"><span><AudioLines size={15} aria-hidden="true" /> English, Kannada, and mixed speech</span><span>Recordings over 20 min are best made on your phone</span></div>
      <div className="page-footnote">{USE_MOCK ? 'Mock mode is active. Processing and results are simulated.' : `Configured API: ${API_BASE_URL}`}</div>
    </motion.main>
  )
}
