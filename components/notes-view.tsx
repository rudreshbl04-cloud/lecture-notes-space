'use client'

import { Children, useEffect, useMemo, useState, type ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import { Check, LoaderCircle, Maximize2, Minimize2, X } from 'lucide-react'
import { sectionsWithTitlesFromNotes, type NoteSectionItem } from '@/lib/utils'
import type { Lecture } from '@/lib/types'

function renderInlineFormatted(text: string): ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g)
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>
    if (part.startsWith('`') && part.endsWith('`')) return <code key={index}>{part.slice(1, -1)}</code>
    if (part.startsWith('*') && part.endsWith('*')) return <em key={index}>{part.slice(1, -1)}</em>
    return part
  })
}

function findFirstText(children: ReactNode): string {
  let value = ''
  Children.forEach(children, (child) => {
    if (!value && typeof child === 'string') value = child
  })
  return value
}

function sectionId(children: ReactNode) {
  const match = findFirstText(children).match(/^\s*\[(\d+)\s*min\]/i)
  return match ? `section-${match[1]}` : undefined
}

type NotesTableData = { headers: string[]; rows: string[][] }

function prepareMarkdown(notes: string) {
  const lines = notes.split('\n')
  const output: string[] = []
  const tables: NotesTableData[] = []
  let inFence = false
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (line.trim().startsWith('```')) inFence = !inFence
    const nextLine = lines[index + 1]?.trim() ?? ''
    if (!inFence && line.trim().startsWith('|') && nextLine.includes('---')) {
      const tableLines = [line.trim()]
      index += 1
      while (index + 1 < lines.length && lines[index + 1].trim().startsWith('|')) {
        index += 1
        tableLines.push(lines[index].trim())
      }
      const cells = tableLines.map((row) =>
        row
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim()),
      )
      const headers = cells[0] ?? []
      const rows = cells.slice(2).map((row) => headers.map((_, column) => row[column] ?? ''))
      const tableIndex = tables.push({ headers, rows }) - 1
      output.push(`[[NOTE_TABLE_${tableIndex}]]`)
    } else {
      output.push(line)
    }
  }
  return { markdown: output.join('\n'), tables }
}

function NotesTable({ table }: { table: NotesTableData }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            {table.headers.map((header, index) => (
              <th key={`${header}-${index}`} scope="col">
                {renderInlineFormatted(header)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.map((cell, index) => (
                <td key={`${rowIndex}-${index}`}>{renderInlineFormatted(cell)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Timeline({ sections, activeMinute }: { sections: NoteSectionItem[]; activeMinute: number | null }) {
  if (sections.length === 0) return null
  return (
    <nav className="timeline-rail" aria-label="Note sections">
      <span className="eyebrow timeline-label">In this lecture</span>
      <ol>
        {sections.map((section) => (
          <li key={section.minute}>
            <a
              href={`#section-${section.minute}`}
              className={activeMinute === section.minute ? 'timeline-link timeline-link-active' : 'timeline-link'}
              onClick={(event) => {
                event.preventDefault()
                document.getElementById(`section-${section.minute}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }}
            >
              <span className="timeline-dot" />
              <span className="timeline-copy">
                <span className="timeline-time">{section.minute} min</span>
                <span className="timeline-title">{section.title}</span>
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  )
}

export function NotesView({
  lecture,
  editing = false,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onJumpToTime,
}: {
  lecture: Lecture
  editing?: boolean
  onStartEdit?: () => void
  onCancelEdit?: () => void
  onSaveEdit?: (notes: string) => Promise<void>
  onJumpToTime?: (minute: number) => void
}) {
  const sections = useMemo(() => sectionsWithTitlesFromNotes(lecture.notes), [lecture.notes])
  const [focus, setFocus] = useState(false)
  const [activeMinute, setActiveMinute] = useState<number | null>(sections[0]?.minute ?? null)
  const [readingProgress, setReadingProgress] = useState(0)
  const [draft, setDraft] = useState(lecture.notes)
  const [saving, setSaving] = useState(false)
  const { markdown, tables } = useMemo(() => prepareMarkdown(lecture.notes), [lecture.notes])

  useEffect(() => {
    setDraft(lecture.notes)
  }, [lecture.notes])

  useEffect(() => {
    document.body.classList.toggle('focus-mode', focus)
    return () => {
      document.body.classList.remove('focus-mode')
    }
  }, [focus])

  useEffect(() => {
    if (!focus) return
    const updateProgress = () => {
      const total = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      setReadingProgress(Math.min(100, Math.max(0, (window.scrollY / total) * 100)))
    }
    updateProgress()
    window.addEventListener('scroll', updateProgress, { passive: true })
    return () => window.removeEventListener('scroll', updateProgress)
  }, [focus])

  useEffect(() => {
    if (sections.length === 0) return
    const elements = sections
      .map((item) => document.getElementById(`section-${item.minute}`))
      .filter((element): element is HTMLElement => element !== null)
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        const minute = visible?.target.id.match(/^section-(\d+)$/)?.[1]
        if (minute) setActiveMinute(Number(minute))
      },
      { rootMargin: '-15% 0px -70% 0px' },
    )
    elements.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [sections, lecture.notes])

  const renderTimeTags = (children: ReactNode): ReactNode =>
    Children.map(children, (child) => {
      if (typeof child !== 'string') return child
      return child.split(/(\[\d+\s*min\]|\(STRESSED\)[^.!?\n]*[.!?]?)/gi).map((part, index) => {
        const minMatch = part.match(/^\[(\d+)\s*min\]$/i)
        if (minMatch) {
          const minute = Number(minMatch[1])
          return onJumpToTime ? (
            <button
              type="button"
              className="note-time note-time-button"
              key={`${part}-${index}`}
              title="Jump to this moment in transcript"
              onClick={() => onJumpToTime(minute)}
            >
              {part}
            </button>
          ) : (
            <span className="note-time" key={`${part}-${index}`}>
              {part}
            </span>
          )
        }
        if (/^\(STRESSED\)/i.test(part)) {
          return (
            <span className="stressed" key={`${part}-${index}`}>
              {part.replace(/^\(STRESSED\)\s*/i, '')}
            </span>
          )
        }
        return part
      })
    })

  const readingComponents = {
    p: ({ children }: { children?: ReactNode }) => {
      const tableIndex = findFirstText(children).trim().match(/^\[\[NOTE_TABLE_(\d+)\]\]$/)?.[1]
      if (tableIndex !== undefined && tables[Number(tableIndex)]) return <NotesTable table={tables[Number(tableIndex)]} />
      return <p id={sectionId(children)}>{renderTimeTags(children)}</p>
    },
    h1: ({ children }: { children?: ReactNode }) => <h1>{renderTimeTags(children)}</h1>,
    h2: ({ children }: { children?: ReactNode }) => <h2>{renderTimeTags(children)}</h2>,
    h3: ({ children }: { children?: ReactNode }) => <h3>{renderTimeTags(children)}</h3>,
    blockquote: ({ children }: { children?: ReactNode }) => (
      <blockquote className="stressed-quote">
        {Children.map(children, (child) => (typeof child === 'string' ? child.replace(/\(STRESSED\)\s*/gi, '') : child))}
      </blockquote>
    ),
  }

  const handleSave = async () => {
    if (!onSaveEdit || saving) return
    setSaving(true)
    try {
      await onSaveEdit(draft)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={`notes-layout ${focus ? 'notes-layout-focus' : ''} ${sections.length === 0 || editing ? 'notes-layout-no-timeline' : ''}`}>
      {!focus && !editing && <Timeline sections={sections} activeMinute={activeMinute} />}
      <div className="notes-main-column">
        <div className="notes-topbar no-print">
          <span className="eyebrow">{editing ? 'Editing Markdown' : `${sections.length || 1} study sections`}</span>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {!editing && onStartEdit && (
              <button className="focus-toggle soft-button" type="button" onClick={onStartEdit}>
                Edit Markdown
              </button>
            )}
            <button
              className="focus-toggle soft-button"
              type="button"
              aria-pressed={focus}
              onClick={() => setFocus((value) => !value)}
            >
              {focus ? (
                <>
                  <Minimize2 size={14} aria-hidden="true" />
                  Exit focus
                </>
              ) : (
                <>
                  <Maximize2 size={14} aria-hidden="true" />
                  Focus mode
                </>
              )}
            </button>
          </div>
        </div>

        {editing ? (
          <div className="notes-editor surface">
            <textarea
              className="input-control notes-editor-textarea"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={20}
              aria-label="Edit lecture notes in Markdown"
            />
            <div className="notes-editor-actions">
              <button type="button" className="soft-button" onClick={onCancelEdit} disabled={saving}>
                <X size={14} aria-hidden="true" />
                Cancel
              </button>
              <button type="button" className="soft-button primary-button" onClick={handleSave} disabled={saving}>
                {saving ? <LoaderCircle size={14} className="spin" aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
                Save notes
              </button>
            </div>
          </div>
        ) : (
          <article className="prose-notes notes-content">
            {lecture.notes.trim() ? (
              <ReactMarkdown components={readingComponents}>{markdown}</ReactMarkdown>
            ) : (
              <div className="empty-content">
                <h2 className="serif-heading">No notes yet</h2>
                <p>Notes will appear here when processing is complete.</p>
              </div>
            )}
          </article>
        )}
      </div>
      {focus && (
        <div className="reading-progress" aria-hidden="true">
          <span style={{ width: `${readingProgress}%` }} />
        </div>
      )}
    </div>
  )
}
