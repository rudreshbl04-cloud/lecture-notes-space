'use client'

import { useEffect, useMemo, useState } from 'react'
import { Copy, Search, X } from 'lucide-react'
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
}: {
  cleaned: Segment[]
  original: Segment[]
  focusTime?: number | null
}) {
  const [version, setVersion] = useState<'cleaned' | 'original'>('cleaned')
  const [query, setQuery] = useState('')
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

  return (
    <section className="transcript-view" aria-label="Lecture transcript">
      <div className="transcript-controls">
        <div className="transcript-switch" role="group" aria-label="Transcript version">
          <button
            type="button"
            className={version === 'cleaned' ? 'selected' : ''}
            aria-pressed={version === 'cleaned'}
            onClick={() => setVersion('cleaned')}
          >
            Cleaned
          </button>
          <button
            type="button"
            className={version === 'original' ? 'selected' : ''}
            aria-pressed={version === 'original'}
            onClick={() => setVersion('original')}
          >
            Original
          </button>
        </div>
        <div className="transcript-right-tools">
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
          {segments.length > 0 && (
            <button type="button" className="soft-button copy-transcript-btn" onClick={copyTranscript}>
              <Copy size={14} aria-hidden="true" />
              Copy
            </button>
          )}
        </div>
      </div>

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
    </section>
  )
}
