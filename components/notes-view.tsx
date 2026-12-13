'use client'

import { Children, useEffect, useMemo, useState, type ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import { Maximize2, Minimize2 } from 'lucide-react'
import { sectionsFromNotes } from '@/lib/utils'
import type { Lecture } from '@/lib/types'

function formatMinute(value: number) {
  const hours = Math.floor(value / 60)
  const minutes = value % 60
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}` : `${minutes} min`
}

function renderTimeTags(children: ReactNode): ReactNode {
  return Children.map(children, (child) => {
    if (typeof child !== 'string') return child
    return child.split(/(\[\d+\s*min\]|\(STRESSED\)[^.!?\n]*[.!?]?)/gi).map((part, index) => {
      if (/^\[\d+\s*min\]$/i.test(part)) return <span className="note-time" key={`${part}-${index}`}>{part}</span>
      if (/^\(STRESSED\)/i.test(part)) return <span className="stressed" key={`${part}-${index}`}>{part.replace(/^\(STRESSED\)\s*/i, '')}</span>
      return part
    })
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
      const cells = tableLines.map((row) => row.replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim()))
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
  return <table><thead><tr>{table.headers.map((header, index) => <th key={`${header}-${index}`} scope="col">{header}</th>)}</tr></thead><tbody>{table.rows.map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, index) => <td key={`${rowIndex}-${index}`}>{cell}</td>)}</tr>)}</tbody></table>
}

export function Timeline({ notes, activeMinute }: { notes: string; activeMinute: number | null }) {
  const sections = useMemo(() => sectionsFromNotes(notes), [notes])
  if (sections.length === 0) return null
  return (
    <nav className="timeline-rail" aria-label="Note sections">
      <span className="eyebrow timeline-label">In this lecture</span>
      <ol>
        {sections.map((minute) => <li key={minute}><a href={`#section-${minute}`} className={activeMinute === minute ? 'timeline-link timeline-link-active' : 'timeline-link'} onClick={(event) => {
          event.preventDefault()
          document.getElementById(`section-${minute}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }}><span className="timeline-dot" />{formatMinute(minute)}</a></li>)}
      </ol>
    </nav>
  )
}

export function NotesView({ lecture, onFocusChange }: { lecture: Lecture; onFocusChange: (enabled: boolean) => void }) {
  const sections = useMemo(() => sectionsFromNotes(lecture.notes), [lecture.notes])
  const [focus, setFocus] = useState(false)
  const [activeMinute, setActiveMinute] = useState<number | null>(sections[0] ?? null)
  const [readingProgress, setReadingProgress] = useState(0)
  const { markdown, tables } = useMemo(() => prepareMarkdown(lecture.notes), [lecture.notes])

  useEffect(() => {
    document.body.classList.toggle('focus-mode', focus)
    onFocusChange(focus)
    return () => { document.body.classList.remove('focus-mode'); onFocusChange(false) }
  }, [focus, onFocusChange])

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
    const elements = sections.map((minute) => document.getElementById(`section-${minute}`)).filter((element): element is HTMLElement => element !== null)
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      const minute = visible?.target.id.match(/^section-(\d+)$/)?.[1]
      if (minute) setActiveMinute(Number(minute))
    }, { rootMargin: '-15% 0px -70% 0px' })
    elements.forEach((element) => observer.observe(element))
    return () => observer.disconnect()
  }, [sections, lecture.notes])

  const readingComponents = {
    p: ({ children }: { children?: ReactNode }) => {
      const tableIndex = findFirstText(children).trim().match(/^\[\[NOTE_TABLE_(\d+)\]\]$/)?.[1]
      if (tableIndex !== undefined && tables[Number(tableIndex)]) return <NotesTable table={tables[Number(tableIndex)]} />
      return <p id={sectionId(children)}>{renderTimeTags(children)}</p>
    },
    h1: ({ children }: { children?: ReactNode }) => <h1>{renderTimeTags(children)}</h1>,
    h2: ({ children }: { children?: ReactNode }) => <h2>{renderTimeTags(children)}</h2>,
    h3: ({ children }: { children?: ReactNode }) => <h3>{renderTimeTags(children)}</h3>,
    blockquote: ({ children }: { children?: ReactNode }) => <blockquote className="stressed-quote">{Children.map(children, (child) => typeof child === 'string' ? child.replace(/\(STRESSED\)\s*/gi, '') : child)}</blockquote>,
  }

  return (
    <div className={`notes-layout ${focus ? 'notes-layout-focus' : ''} ${sections.length === 0 ? 'notes-layout-no-timeline' : ''}`}>
      {!focus && <Timeline notes={lecture.notes} activeMinute={activeMinute} />}
      <article className="prose-notes notes-content">
        {lecture.notes.trim() ? <ReactMarkdown components={readingComponents}>{markdown}</ReactMarkdown> : <div className="empty-content"><h2 className="serif-heading">No notes yet</h2><p>Notes will appear here when processing is complete.</p></div>}
      </article>
      <button className="focus-toggle soft-button" type="button" aria-pressed={focus} onClick={() => setFocus((value) => !value)}>{focus ? <><Minimize2 size={15} aria-hidden="true" />Exit focus</> : <><Maximize2 size={15} aria-hidden="true" />Focus mode</>}</button>
      {focus && <div className="reading-progress" aria-hidden="true"><span style={{ width: `${readingProgress}%` }} /></div>}
    </div>
  )
}
