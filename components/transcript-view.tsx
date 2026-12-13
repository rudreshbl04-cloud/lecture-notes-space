'use client'

import { useEffect, useMemo, useState } from 'react'
import { Check, Copy, LoaderCircle, Pencil, Plus, Search, Sparkles, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import type { Segment } from '@/lib/types'
import { formatTimestamp } from '@/lib/utils'

function highlight(text: string, query: string) {
  if (!query.trim()) return text
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const parts = text.split(new RegExp(`(${escaped})`, 'ig'))
  return parts.map((part, index) =>
    part.toLowerCase() === query.toLowerCase() ? <mark key={`${part}-${index}`}>{part}</mark> : part,
  )
}

export function TranscriptView({
  cleaned,
  original,
  focusTime = null,
  onSaveTranscript,
}: {
  cleaned: Segment[]
  original: Segment[]
  focusTime?: number | null
  onSaveTranscript?: (segments: Segment[]) => Promise<void>
}) {
  const [version, setVersion] = useState<'cleaned' | 'original'>('cleaned')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(false)
  const [draftSegments, setDraftSegments] = useState<Segment[]>(cleaned)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setDraftSegments(cleaned)
  }, [cleaned])

  const segments = version === 'cleaned' ? cleaned : original
  const hasQuery = Boolean(query.trim())
  const matches = useMemo(
    () => segments.filter((segment) => !hasQuery || segment.text.toLowerCase().includes(query.trim().toLowerCase())),
    [segments, hasQuery, query],
  )
  const emphasis = segments.flatMap((segment, index) => (segment.emphasis ? [index] : []))

  useEffect(() => {
    if (focusTime === null || segments.length === 0) return
    let bestIndex = 0
    let bestDiff = Infinity
    segments.forEach((seg, idx) => {
      const diff = Math.abs(seg.start - focusTime)
      if (diff < bestDiff) {
        bestDiff = diff
        bestIndex = idx
      }
    })
    const timer = window.setTimeout(() => {
      document.getElementById(`transcript-segment-${bestIndex}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [focusTime, segments])

  const copyTranscript = async () => {
    const plain = segments.map((s) => `[${formatTimestamp(s.start)}] ${s.text}`).join('\n')
    try {
      await navigator.clipboard.writeText(plain)
      toast.success('Transcript copied')
    } catch {
      toast.error('Could not copy transcript.')
    }
  }

  const saveSegments = async () => {
    if (!onSaveTranscript || saving) return
    setSaving(true)
    try {
      const cleanedList = draftSegments.filter((s) => s.text.trim())
      await onSaveTranscript(cleanedList)
      setEditing(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not save transcript.')
    } finally {
      setSaving(false)
    }
  }

  const addSegment = () => {
    const lastEnd = draftSegments[draftSegments.length - 1]?.end ?? 0
    setDraftSegments((prev) => [...prev, { start: lastEnd, end: lastEnd + 30, text: '', emphasis: false }])
  }

  return (
    <section className="transcript-view" aria-label="Lecture transcript">
      <div className="transcript-controls">
        <div className="transcript-switch" role="group" aria-label="Transcript version">
          <button
            type="button"
            className={version === 'cleaned' ? 'selected' : ''}
            aria-pressed={version === 'cleaned'}
            disabled={editing}
            onClick={() => setVersion('cleaned')}
          >
            Cleaned
          </button>
          <button
            type="button"
            className={version === 'original' ? 'selected' : ''}
            aria-pressed={version === 'original'}
            disabled={editing}
            onClick={() => setVersion('original')}
          >
            Original
          </button>
        </div>
        <div className="transcript-right-tools">
          {!editing && (
            <label className="transcript-search">
              <Search size={15} aria-hidden="true" />
              <span className="sr-only">Search transcript</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find in transcript" />
              <span className="match-count" aria-live="polite">
                {hasQuery
                  ? `${matches.length} ${matches.length === 1 ? 'match' : 'matches'}`
                  : `${segments.length} ${segments.length === 1 ? 'segment' : 'segments'}`}
              </span>
              {query && (
                <button type="button" aria-label="Clear transcript search" onClick={() => setQuery('')}>
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </label>
          )}
          {segments.length > 0 && !editing && (
            <button type="button" className="soft-button copy-transcript-btn" onClick={copyTranscript}>
              <Copy size={14} aria-hidden="true" />
              Copy
            </button>
          )}
          {onSaveTranscript && (
            <button
              type="button"
              className="soft-button copy-transcript-btn"
              onClick={() => {
                setVersion('cleaned')
                setDraftSegments(cleaned)
                setEditing((v) => !v)
              }}
            >
              <Pencil size={14} aria-hidden="true" />
              {editing ? 'Cancel edit' : 'Edit'}
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <div className="surface transcript-editor" style={{ marginTop: 18 }}>
          <div className="transcript-editor-list">
            {draftSegments.map((seg, idx) => (
              <div key={idx} className="transcript-editor-row">
                <span className="transcript-time">{formatTimestamp(seg.start)}</span>
                <textarea
                  className="input-control"
                  rows={2}
                  value={seg.text}
                  onChange={(e) =>
                    setDraftSegments((prev) => prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item)))
                  }
                  aria-label={`Transcript segment ${idx + 1}`}
                />
                <div className="transcript-editor-row-actions">
                  <button
                    type="button"
                    className={`status-pill ${seg.emphasis ? 'status-pill-active' : ''}`}
                    onClick={() =>
                      setDraftSegments((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, emphasis: !item.emphasis } : item)),
                      )
                    }
                  >
                    <Sparkles size={12} aria-hidden="true" />
                    {seg.emphasis ? 'Stressed' : 'Stress'}
                  </button>
                  <button
                    type="button"
                    className="text-action danger-text"
                    aria-label="Delete segment"
                    onClick={() => setDraftSegments((prev) => prev.filter((_, i) => i !== idx))}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="notes-editor-actions" style={{ justifyContent: 'space-between' }}>
            <button type="button" className="soft-button" onClick={addSegment}>
              <Plus size={14} aria-hidden="true" />
              Add segment
            </button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="soft-button" onClick={() => setEditing(false)} disabled={saving}>
                Cancel
              </button>
              <button type="button" className="soft-button primary-button" onClick={saveSegments} disabled={saving}>
                {saving ? <LoaderCircle size={14} className="spin" aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
                Save transcript
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="transcript-minimap" aria-label={`${emphasis.length} emphasized moments in this transcript`}>
            <span className="eyebrow">Emphasized moments</span>
            <div className="minimap-track">
              {segments.length === 0 ? (
                <span className="minimap-empty">No transcript segments</span>
              ) : (
                emphasis.map((index) => (
                  <button
                    key={index}
                    type="button"
                    className="minimap-tick"
                    style={{ left: `${segments.length <= 1 ? 0 : (index / (segments.length - 1)) * 100}%` }}
                    aria-label={`Jump to emphasized moment at ${formatTimestamp(segments[index].start)}`}
                    onClick={() =>
                      document.getElementById(`transcript-segment-${index}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                    }
                  />
                ))
              )}
            </div>
          </div>

          <div className="transcript-list" aria-live="polite">
            {matches.length === 0 && segments.length > 0 ? (
              <div className="empty-content transcript-empty">
                <h2 className="serif-heading">No matches</h2>
                <p>Try a different word or clear your search.</p>
              </div>
            ) : (
              matches.map((segment) => {
                const originalIndex = segments.indexOf(segment)
                return (
                  <article
                    id={`transcript-segment-${originalIndex}`}
                    key={`${version}-${segment.start}-${originalIndex}`}
                    className={`transcript-segment ${segment.emphasis ? 'transcript-emphasis' : ''}`}
                  >
                    <time className="transcript-time" dateTime={`PT${segment.start}S`}>
                      {formatTimestamp(segment.start)}
                    </time>
                    <p>{highlight(segment.text, query)}</p>
                    {segment.emphasis && (
                      <span className="emphasis-mark" aria-label="Teacher stressed this moment">
                        Teacher stressed
                      </span>
                    )}
                  </article>
                )
              })
            )}
          </div>

          {segments.length === 0 && (
            <div className="empty-content">
              <h2 className="serif-heading">No transcript yet</h2>
              <p>The transcript will be available once processing is complete.</p>
            </div>
          )}
        </>
      )}
    </section>
  )
}
